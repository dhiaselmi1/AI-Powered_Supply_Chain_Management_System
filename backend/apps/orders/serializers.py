from rest_framework import serializers
from .models import Supplier, PurchaseOrder, OrderItem


class SupplierSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = [
            'id', 'name', 'contact_name', 'email', 'phone',
            'address', 'is_active', 'performance_score',
            'created_at', 'updated_at',
        ]


class OrderItemSerializer(serializers.ModelSerializer):
    product_sku  = serializers.CharField(source='product.sku', read_only=True)
    product_name = serializers.CharField(source='product.name', read_only=True)
    line_total   = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    is_fully_received = serializers.BooleanField(read_only=True)

    class Meta:
        model  = OrderItem
        fields = [
            'id', 'product', 'product_sku', 'product_name',
            'quantity', 'unit_price', 'line_total',
            'received_quantity', 'is_fully_received',
        ]


class PurchaseOrderSerializer(serializers.ModelSerializer):
    items            = OrderItemSerializer(many=True, read_only=True)
    items_count      = serializers.IntegerField(read_only=True)
    status_label     = serializers.CharField(read_only=True)
    supplier_name    = serializers.CharField(source='supplier.name', read_only=True)
    warehouse_name   = serializers.CharField(source='warehouse.name', read_only=True)
    created_by_name  = serializers.CharField(source='created_by.username', read_only=True)
    approved_by_name = serializers.CharField(source='approved_by.username', read_only=True)

    class Meta:
        model  = PurchaseOrder
        fields = [
            'id', 'reference', 'supplier', 'supplier_name',
            'warehouse', 'warehouse_name',
            'status', 'status_label', 'source',
            'total_amount', 'expected_delivery',
            'submitted_at', 'approved_at', 'sent_at', 'received_at',
            'created_by', 'created_by_name',
            'approved_by', 'approved_by_name',
            'note', 'rejection_reason',
            'items', 'items_count',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'reference', 'total_amount', 'status',
            'submitted_at', 'approved_at', 'sent_at', 'received_at',
        ]


class PurchaseOrderCreateSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True)

    class Meta:
        model  = PurchaseOrder
        fields = ['supplier', 'warehouse', 'source', 'expected_delivery', 'note', 'items']

    def create(self, validated_data):
        items_data = validated_data.pop('items')
        user       = self.context['request'].user
        order      = PurchaseOrder.objects.create(created_by=user, **validated_data)
        for item in items_data:
            OrderItem.objects.create(order=order, **item)
        order.recalculate_total()
        return order


class PurchaseOrderListSerializer(serializers.ModelSerializer):
    supplier_name  = serializers.CharField(source='supplier.name', read_only=True)
    warehouse_name = serializers.CharField(source='warehouse.name', read_only=True)
    items_count    = serializers.IntegerField(read_only=True)
    status_label   = serializers.CharField(read_only=True)

    class Meta:
        model  = PurchaseOrder
        fields = [
            'id', 'reference', 'supplier_name', 'warehouse_name',
            'status', 'status_label', 'source', 'total_amount',
            'items_count', 'expected_delivery',
            'created_at', 'updated_at',
        ]