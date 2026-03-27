from django.contrib import admin
from .models import Warehouse, Category, Product, StockItem, StockMovement

@admin.register(Warehouse)
class WarehouseAdmin(admin.ModelAdmin):
    list_display = ['name', 'location', 'capacity', 'current_stock_count', 'occupancy_rate', 'is_active']
    list_filter = ['is_active']
    search_fields = ['name', 'location']

@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ['name']

@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ['sku', 'name', 'category', 'unit_price', 'reorder_point', 'is_active']
    list_filter = ['category', 'is_active']
    search_fields = ['sku', 'name']

@admin.register(StockItem)
class StockItemAdmin(admin.ModelAdmin):
    list_display = ['product', 'warehouse', 'quantity', 'status', 'updated_at']
    list_filter = ['warehouse']

@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = ['stock_item', 'movement_type', 'quantity', 'quantity_before', 'quantity_after', 'performed_by', 'created_at']
    list_filter = ['movement_type']
    readonly_fields = ['quantity_before', 'quantity_after', 'created_at']
