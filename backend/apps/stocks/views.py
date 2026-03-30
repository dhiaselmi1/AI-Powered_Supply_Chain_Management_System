from django.db.models import Sum, F, Q, Count
from django.utils import timezone
from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
import json

from .models import Warehouse, Category, Product, StockItem, StockMovement
from .serializers import (
    WarehouseSerializer, CategorySerializer, ProductSerializer,
    StockItemSerializer, StockMovementSerializer, StockDashboardSerializer
)


class WarehouseViewSet(viewsets.ModelViewSet):
    queryset = Warehouse.objects.filter(is_active=True)
    serializer_class = WarehouseSerializer
    permission_classes = [IsAuthenticated]

    @action(detail=True, methods=['get'])
    def stocks(self, request, pk=None):
        """Retourne tous les stocks d'un entrepôt"""
        warehouse = self.get_object()
        stocks = StockItem.objects.filter(warehouse=warehouse).select_related('product')
        serializer = StockItemSerializer(stocks, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'])
    def kpis(self, request, pk=None):
        """KPIs détaillés d'un entrepôt avec top produits critiques"""
        warehouse = self.get_object()
        stocks = StockItem.objects.filter(warehouse=warehouse).select_related('product')

        total_value = stocks.aggregate(
            v=Sum(F('quantity') * F('product__unit_price'))
        )['v'] or 0

        critical_items = stocks.filter(
            quantity__lte=F('product__reorder_point'), quantity__gt=0
        )
        out_items = stocks.filter(quantity=0)

        # Top 5 produits les plus critiques (ratio qty/seuil le plus bas)
        top_critical = []
        for s in critical_items.order_by('quantity')[:5]:
            top_critical.append({
                'sku': s.product.sku,
                'name': s.product.name,
                'quantity': s.quantity,
                'reorder_point': s.product.reorder_point,
                'status': s.status,
            })

        # Mouvements des 7 derniers jours
        from datetime import timedelta
        since = timezone.now() - timedelta(days=7)
        movements_7d = StockMovement.objects.filter(
            stock_item__warehouse=warehouse,
            created_at__gte=since
        ).count()

        return Response({
            'warehouse_id': warehouse.id,
            'warehouse_name': warehouse.name,
            'location': warehouse.location,
            'latitude': float(warehouse.latitude) if warehouse.latitude else None,
            'longitude': float(warehouse.longitude) if warehouse.longitude else None,
            'capacity': warehouse.capacity,
            'occupancy_rate': warehouse.occupancy_rate,
            'current_stock_count': warehouse.current_stock_count,
            'total_stock_value': float(total_value),
            'total_skus': stocks.count(),
            'critical_items': critical_items.count(),
            'out_of_stock': out_items.count(),
            'ok_items': stocks.filter(quantity__gt=F('product__reorder_point')).count(),
            'movements_7d': movements_7d,
            'top_critical': top_critical,
        })

    @action(detail=False, methods=['get'])
    def geojson(self, request):
        """
        Retourne tous les entrepôts au format GeoJSON pour Leaflet.
        GET /api/stocks/warehouses/geojson/
        """
        warehouses = Warehouse.objects.filter(
            is_active=True,
            latitude__isnull=False,
            longitude__isnull=False,
        )

        features = []
        for w in warehouses:
            stocks = StockItem.objects.filter(warehouse=w)
            critical = stocks.filter(
                quantity__lte=F('product__reorder_point'), quantity__gt=0
            ).count()
            out_of_stock = stocks.filter(quantity=0).count()

            # Couleur du marqueur selon l'état dominant
            if out_of_stock > 0:
                marker_color = 'red'
            elif critical > 0:
                marker_color = 'orange'
            else:
                marker_color = 'green'

            features.append({
                'type': 'Feature',
                'geometry': {
                    'type': 'Point',
                    'coordinates': [float(w.longitude), float(w.latitude)],
                },
                'properties': {
                    'id': w.id,
                    'name': w.name,
                    'location': w.location,
                    'capacity': w.capacity,
                    'current_stock_count': w.current_stock_count,
                    'occupancy_rate': w.occupancy_rate,
                    'total_skus': stocks.count(),
                    'critical_items': critical,
                    'out_of_stock': out_of_stock,
                    'marker_color': marker_color,
                }
            })

        return Response({
            'type': 'FeatureCollection',
            'features': features,
            'meta': {
                'total_warehouses': len(features),
                'warehouses_with_alerts': sum(
                    1 for f in features
                    if f['properties']['critical_items'] > 0
                    or f['properties']['out_of_stock'] > 0
                ),
            }
        })

    @action(detail=False, methods=['get'])
    def map_overview(self, request):
        """
        Vue synthétique de tous les entrepôts pour le panneau latéral de la carte.
        GET /api/stocks/warehouses/map_overview/
        """
        warehouses = Warehouse.objects.filter(is_active=True)
        result = []
        for w in warehouses:
            stocks = StockItem.objects.filter(warehouse=w)
            critical = stocks.filter(
                quantity__lte=F('product__reorder_point'), quantity__gt=0
            ).count()
            result.append({
                'id': w.id,
                'name': w.name,
                'location': w.location,
                'occupancy_rate': w.occupancy_rate,
                'current_stock_count': w.current_stock_count,
                'capacity': w.capacity,
                'critical_items': critical,
                'out_of_stock': stocks.filter(quantity=0).count(),
                'latitude': float(w.latitude) if w.latitude else None,
                'longitude': float(w.longitude) if w.longitude else None,
            })
        return Response(result)


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsAuthenticated]


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.filter(is_active=True).select_related('category')
    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'sku', 'category__name']
    ordering_fields = ['name', 'sku', 'unit_price', 'created_at']

    @action(detail=True, methods=['get'])
    def stock_levels(self, request, pk=None):
        """Niveaux de stock d'un produit dans tous les entrepôts"""
        product = self.get_object()
        stocks = StockItem.objects.filter(product=product).select_related('warehouse')
        serializer = StockItemSerializer(stocks, many=True)
        return Response(serializer.data)


class StockItemViewSet(viewsets.ModelViewSet):
    queryset = StockItem.objects.select_related('product', 'warehouse').all()
    serializer_class = StockItemSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        warehouse_id = self.request.query_params.get('warehouse')
        status_filter = self.request.query_params.get('status')
        if warehouse_id:
            qs = qs.filter(warehouse_id=warehouse_id)
        if status_filter == 'critical':
            qs = qs.filter(quantity__lte=F('product__reorder_point'), quantity__gt=0)
        elif status_filter == 'out_of_stock':
            qs = qs.filter(quantity=0)
        elif status_filter == 'ok':
            qs = qs.filter(quantity__gt=F('product__reorder_point'))
        return qs

    @action(detail=False, methods=['get'])
    def alerts(self, request):
        """Stocks en dessous du seuil de réapprovisionnement"""
        critical = StockItem.objects.filter(
            quantity__lte=F('product__reorder_point')
        ).select_related('product', 'warehouse')
        serializer = StockItemSerializer(critical, many=True)
        return Response({
            'count': critical.count(),
            'items': serializer.data
        })


class StockMovementViewSet(viewsets.ModelViewSet):
    queryset = StockMovement.objects.select_related(
        'stock_item__product', 'stock_item__warehouse', 'performed_by'
    ).all()
    serializer_class = StockMovementSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['created_at', 'movement_type']

    def get_queryset(self):
        qs = super().get_queryset()
        stock_item_id = self.request.query_params.get('stock_item')
        movement_type = self.request.query_params.get('type')
        if stock_item_id:
            qs = qs.filter(stock_item_id=stock_item_id)
        if movement_type:
            qs = qs.filter(movement_type=movement_type)
        return qs

    def perform_create(self, serializer):
        movement = serializer.save(performed_by=self.request.user)
        # Envoi de la mise à jour en temps réel via WebSocket
        self._broadcast_stock_update(movement)

    def _broadcast_stock_update(self, movement):
        """Diffuse la mise à jour de stock à tous les clients connectés"""
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            'stock_updates',
            {
                'type': 'stock_update',
                'data': {
                    'stock_item_id': movement.stock_item.id,
                    'product_sku': movement.stock_item.product.sku,
                    'product_name': movement.stock_item.product.name,
                    'warehouse_name': movement.stock_item.warehouse.name,
                    'quantity_after': movement.quantity_after,
                    'movement_type': movement.movement_type,
                    'status': movement.stock_item.status,
                    'timestamp': movement.created_at.isoformat(),
                }
            }
        )


class DashboardViewSet(viewsets.ViewSet):
    """KPIs globaux pour le dashboard temps réel"""
    permission_classes = [IsAuthenticated]

    @action(detail=False, methods=['get'])
    def summary(self, request):
        today = timezone.now().date()
        total_value = StockItem.objects.aggregate(
            value=Sum(F('quantity') * F('product__unit_price'))
        )['value'] or 0

        data = {
            'total_products': Product.objects.filter(is_active=True).count(),
            'total_warehouses': Warehouse.objects.filter(is_active=True).count(),
            'critical_stock_count': StockItem.objects.filter(
                quantity__lte=F('product__reorder_point'), quantity__gt=0
            ).count(),
            'out_of_stock_count': StockItem.objects.filter(quantity=0).count(),
            'total_stock_value': total_value,
            'movements_today': StockMovement.objects.filter(
                created_at__date=today
            ).count(),
        }
        serializer = StockDashboardSerializer(data)
        return Response(serializer.data)
