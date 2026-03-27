from rest_framework import serializers
from .models import Warehouse, Category, Product, StockItem, StockMovement


class WarehouseSerializer(serializers.ModelSerializer):
    current_stock_count = serializers.ReadOnlyField()
    occupancy_rate = serializers.ReadOnlyField()

    class Meta:
        model = Warehouse
        fields = [
            'id', 'name', 'location', 'latitude', 'longitude',
            'capacity', 'is_active', 'current_stock_count',
            'occupancy_rate', 'created_at'
        ]


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'description']


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)

    class Meta:
        model = Product
        fields = [
            'id', 'sku', 'name', 'description', 'category', 'category_name',
            'unit_price', 'unit', 'reorder_point', 'reorder_quantity',
            'lead_time_days', 'is_active', 'created_at', 'updated_at'
        ]


class StockItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_sku = serializers.CharField(source='product.sku', read_only=True)
    warehouse_name = serializers.CharField(source='warehouse.name', read_only=True)
    is_below_reorder_point = serializers.ReadOnlyField()
    status = serializers.ReadOnlyField()
    reorder_point = serializers.IntegerField(source='product.reorder_point', read_only=True)

    class Meta:
        model = StockItem
        fields = [
            'id', 'product', 'product_name', 'product_sku',
            'warehouse', 'warehouse_name', 'quantity',
            'reorder_point', 'is_below_reorder_point', 'status', 'updated_at'
        ]


class StockMovementSerializer(serializers.ModelSerializer):
    performed_by_name = serializers.CharField(source='performed_by.username', read_only=True)
    product_sku = serializers.CharField(source='stock_item.product.sku', read_only=True)
    warehouse_name = serializers.CharField(source='stock_item.warehouse.name', read_only=True)

    class Meta:
        model = StockMovement
        fields = [
            'id', 'stock_item', 'product_sku', 'warehouse_name',
            'movement_type', 'quantity', 'quantity_before', 'quantity_after',
            'reference', 'note', 'performed_by', 'performed_by_name', 'created_at'
        ]
        read_only_fields = ['quantity_before', 'quantity_after']

    def create(self, validated_data):
        stock_item = validated_data['stock_item']
        quantity = validated_data['quantity']
        validated_data['quantity_before'] = stock_item.quantity
        validated_data['quantity_after'] = stock_item.quantity + quantity
        return super().create(validated_data)


class StockDashboardSerializer(serializers.Serializer):
    """Sérialiseur pour les KPIs du dashboard temps réel"""
    total_products = serializers.IntegerField()
    total_warehouses = serializers.IntegerField()
    critical_stock_count = serializers.IntegerField()
    out_of_stock_count = serializers.IntegerField()
    total_stock_value = serializers.DecimalField(max_digits=15, decimal_places=2)
    movements_today = serializers.IntegerField()
