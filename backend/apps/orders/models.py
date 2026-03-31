from django.db import models
from django.contrib.auth.models import User
from apps.stocks.models import Product, Warehouse


class Supplier(models.Model):
    name = models.CharField(max_length=200)
    contact_name = models.CharField(max_length=100, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=30, blank=True)
    address = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    performance_score = models.DecimalField(
        max_digits=5, decimal_places=2, default=100.00,
        help_text="Score qualité 0-100 basé sur délais et conformité"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class PurchaseOrder(models.Model):
    STATUS_CHOICES = [
        ('draft',    'Brouillon'),
        ('pending',  "En attente d'approbation"),
        ('approved', 'Approuvé'),
        ('sent',     'Envoyé au fournisseur'),
        ('received', 'Réceptionné'),
        ('rejected', 'Rejeté'),
    ]
    SOURCE_CHOICES = [
        ('manual',    'Création manuelle'),
        ('automatic', 'Génération automatique'),
    ]

    reference = models.CharField(max_length=50, unique=True, blank=True)
    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT, related_name='purchase_orders')
    warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT, related_name='purchase_orders')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    source = models.CharField(max_length=20, choices=SOURCE_CHOICES, default='manual')
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    expected_delivery = models.DateField(null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    approved_at  = models.DateTimeField(null=True, blank=True)
    sent_at      = models.DateTimeField(null=True, blank=True)
    received_at  = models.DateTimeField(null=True, blank=True)
    created_by   = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='created_orders')
    approved_by  = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='approved_orders')
    note = models.TextField(blank=True)
    rejection_reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.reference} — {self.supplier.name} ({self.status})"

    def save(self, *args, **kwargs):
        if not self.reference:
            super().save(*args, **kwargs)
            self.reference = f"PO-{self.created_at.year}-{self.id:05d}"
            PurchaseOrder.objects.filter(pk=self.pk).update(reference=self.reference)
        else:
            super().save(*args, **kwargs)

    def recalculate_total(self):
        from django.db.models import Sum, F
        total = self.items.aggregate(t=Sum(F('quantity') * F('unit_price')))['t'] or 0
        self.total_amount = total
        PurchaseOrder.objects.filter(pk=self.pk).update(total_amount=total)

    @property
    def items_count(self):
        return self.items.count()

    @property
    def status_label(self):
        return dict(self.STATUS_CHOICES).get(self.status, self.status)


class OrderItem(models.Model):
    order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name='order_items')
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    received_quantity = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        unique_together = ('order', 'product')

    def __str__(self):
        return f"{self.product.sku} x{self.quantity} @ {self.order.reference}"

    @property
    def line_total(self):
        return self.quantity * self.unit_price

    @property
    def is_fully_received(self):
        return self.received_quantity is not None and self.received_quantity >= self.quantity