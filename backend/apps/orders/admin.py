from django.contrib import admin
from .models import Supplier, PurchaseOrder, OrderItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ['line_total']


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display  = ['name', 'contact_name', 'email', 'phone', 'performance_score', 'is_active']
    list_filter   = ['is_active']
    search_fields = ['name', 'email']


@admin.register(PurchaseOrder)
class PurchaseOrderAdmin(admin.ModelAdmin):
    list_display    = ['reference', 'supplier', 'warehouse', 'status', 'source', 'total_amount', 'created_at']
    list_filter     = ['status', 'source', 'supplier', 'warehouse']
    search_fields   = ['reference', 'supplier__name']
    readonly_fields = ['reference', 'total_amount', 'submitted_at', 'approved_at', 'sent_at', 'received_at']
    inlines         = [OrderItemInline]