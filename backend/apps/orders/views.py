from django.utils import timezone
from django.db.models import F
from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync

from .models import Supplier, PurchaseOrder, OrderItem
from .serializers import (
    SupplierSerializer,
    PurchaseOrderSerializer,
    PurchaseOrderCreateSerializer,
    PurchaseOrderListSerializer,
)
from apps.stocks.models import StockItem, StockMovement


class SupplierViewSet(viewsets.ModelViewSet):
    queryset = Supplier.objects.filter(is_active=True)
    serializer_class = SupplierSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'contact_name', 'email']
    ordering_fields = ['name', 'performance_score', 'created_at']


class PurchaseOrderViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['reference', 'supplier__name']
    ordering_fields = ['created_at', 'total_amount', 'status']

    def get_queryset(self):
        qs = PurchaseOrder.objects.select_related(
            'supplier', 'warehouse', 'created_by', 'approved_by'
        ).prefetch_related('items__product')

        status_filter = self.request.query_params.get('status')
        supplier_id   = self.request.query_params.get('supplier')
        warehouse_id  = self.request.query_params.get('warehouse')

        if status_filter:
            qs = qs.filter(status=status_filter)
        if supplier_id:
            qs = qs.filter(supplier_id=supplier_id)
        if warehouse_id:
            qs = qs.filter(warehouse_id=warehouse_id)
        return qs

    def get_serializer_class(self):
        if self.action == 'create':
            return PurchaseOrderCreateSerializer
        if self.action == 'list':
            return PurchaseOrderListSerializer
        return PurchaseOrderSerializer

    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        order = self.get_object()
        if order.status != 'draft':
            return Response(
                {'error': f"Impossible de soumettre : statut actuel = {order.status}"},
                status=status.HTTP_400_BAD_REQUEST
            )
        if not order.items.exists():
            return Response(
                {'error': "La commande ne contient aucun article."},
                status=status.HTTP_400_BAD_REQUEST
            )
        order.status = 'pending'
        order.submitted_at = timezone.now()
        order.save(update_fields=['status', 'submitted_at', 'updated_at'])
        self._broadcast(order, 'order_submitted')
        return Response(PurchaseOrderSerializer(order).data)

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        order = self.get_object()
        if order.status != 'pending':
            return Response(
                {'error': f"Impossible d'approuver : statut actuel = {order.status}"},
                status=status.HTTP_400_BAD_REQUEST
            )
        order.status = 'approved'
        order.approved_at = timezone.now()
        order.approved_by = request.user
        order.save(update_fields=['status', 'approved_at', 'approved_by', 'updated_at'])
        self._broadcast(order, 'order_approved')
        return Response(PurchaseOrderSerializer(order).data)

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        order = self.get_object()
        if order.status != 'pending':
            return Response(
                {'error': f"Impossible de rejeter : statut actuel = {order.status}"},
                status=status.HTTP_400_BAD_REQUEST
            )
        order.status = 'rejected'
        order.rejection_reason = request.data.get('reason', '')
        order.save(update_fields=['status', 'rejection_reason', 'updated_at'])
        self._broadcast(order, 'order_rejected')
        return Response(PurchaseOrderSerializer(order).data)

    @action(detail=True, methods=['post'])
    def mark_sent(self, request, pk=None):
        order = self.get_object()
        if order.status != 'approved':
            return Response(
                {'error': f"Impossible : statut actuel = {order.status}"},
                status=status.HTTP_400_BAD_REQUEST
            )
        order.status = 'sent'
        order.sent_at = timezone.now()
        order.save(update_fields=['status', 'sent_at', 'updated_at'])
        self._broadcast(order, 'order_sent')
        return Response(PurchaseOrderSerializer(order).data)

    @action(detail=True, methods=['post'])
    def receive(self, request, pk=None):
        order = self.get_object()
        if order.status != 'sent':
            return Response(
                {'error': f"Impossible de réceptionner : statut actuel = {order.status}"},
                status=status.HTTP_400_BAD_REQUEST
            )
        for entry in request.data.get('items', []):
            try:
                item = order.items.get(id=entry['order_item_id'])
            except OrderItem.DoesNotExist:
                continue
            received_qty = int(entry.get('received_qty', item.quantity))
            item.received_quantity = received_qty
            item.save(update_fields=['received_quantity'])

            stock_item, _ = StockItem.objects.get_or_create(
                product=item.product,
                warehouse=order.warehouse,
                defaults={'quantity': 0}
            )
            StockMovement.objects.create(
                stock_item=stock_item,
                movement_type='in',
                quantity=received_qty,
                quantity_before=stock_item.quantity,
                quantity_after=stock_item.quantity + received_qty,
                reference=order.reference,
                note=f"Réception commande {order.reference}",
                performed_by=request.user,
            )

        order.status = 'received'
        order.received_at = timezone.now()
        order.save(update_fields=['status', 'received_at', 'updated_at'])
        self._broadcast(order, 'order_received')
        return Response(PurchaseOrderSerializer(order).data)

    @action(detail=False, methods=['post'])
    def auto_generate(self, request):
        supplier_id  = request.data.get('supplier_id')
        warehouse_id = request.data.get('warehouse_id')

        if not supplier_id:
            return Response({'error': 'supplier_id requis.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            supplier = Supplier.objects.get(id=supplier_id)
        except Supplier.DoesNotExist:
            return Response({'error': 'Fournisseur introuvable.'}, status=404)

        critical_stocks = StockItem.objects.filter(
            quantity__lte=F('product__reorder_point')
        ).select_related('product', 'warehouse')

        if warehouse_id:
            critical_stocks = critical_stocks.filter(warehouse_id=warehouse_id)

        if not critical_stocks.exists():
            return Response(
                {'message': 'Aucun stock critique. Aucune commande générée.'},
                status=status.HTTP_200_OK
            )

        orders_by_warehouse: dict = {}
        for stock in critical_stocks:
            wid = stock.warehouse_id
            if wid not in orders_by_warehouse:
                orders_by_warehouse[wid] = {'warehouse': stock.warehouse, 'items': []}
            orders_by_warehouse[wid]['items'].append({
                'product':    stock.product,
                'quantity':   stock.product.reorder_quantity,
                'unit_price': stock.product.unit_price,
            })

        created_orders = []
        for wid, data in orders_by_warehouse.items():
            order = PurchaseOrder.objects.create(
                supplier=supplier,
                warehouse=data['warehouse'],
                source='automatic',
                status='draft',
                created_by=request.user,
            )
            for item_data in data['items']:
                OrderItem.objects.create(
                    order=order,
                    product=item_data['product'],
                    quantity=item_data['quantity'],
                    unit_price=item_data['unit_price'],
                )
            order.recalculate_total()
            self._broadcast(order, 'order_created')
            created_orders.append(order)

        return Response({
            'message': f"{len(created_orders)} commande(s) générée(s).",
            'orders': PurchaseOrderListSerializer(created_orders, many=True).data,
        }, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'])
    def stats(self, request):
        from django.db.models import Sum
        qs = PurchaseOrder.objects.all()
        return Response({
            'total':       qs.count(),
            'draft':       qs.filter(status='draft').count(),
            'pending':     qs.filter(status='pending').count(),
            'approved':    qs.filter(status='approved').count(),
            'sent':        qs.filter(status='sent').count(),
            'received':    qs.filter(status='received').count(),
            'rejected':    qs.filter(status='rejected').count(),
            'total_value': qs.exclude(status='rejected').aggregate(
                v=Sum('total_amount')
            )['v'] or 0,
        })

    def _broadcast(self, order: PurchaseOrder, event_type: str):
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            'order_updates',
            {
                'type': 'order_update',
                'data': {
                    'event':        event_type,
                    'order_id':     order.id,
                    'reference':    order.reference,
                    'status':       order.status,
                    'status_label': order.status_label,
                    'supplier':     order.supplier.name,
                    'warehouse':    order.warehouse.name,
                    'total_amount': str(order.total_amount),
                    'timestamp':    timezone.now().isoformat(),
                }
            }
        )