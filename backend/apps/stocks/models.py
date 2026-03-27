from django.db import models
from django.contrib.auth.models import User


class Warehouse(models.Model):
    """Entrepôt physique"""
    name = models.CharField(max_length=100)
    location = models.CharField(max_length=200)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    capacity = models.PositiveIntegerField(help_text="Capacité maximale en unités")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name

    @property
    def current_stock_count(self):
        return self.stock_items.aggregate(
            total=models.Sum('quantity')
        )['total'] or 0

    @property
    def occupancy_rate(self):
        if self.capacity == 0:
            return 0
        return round((self.current_stock_count / self.capacity) * 100, 1)


class Category(models.Model):
    """Catégorie de produit"""
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)

    class Meta:
        verbose_name_plural = 'categories'

    def __str__(self):
        return self.name


class Product(models.Model):
    """Produit référencé dans le système"""
    sku = models.CharField(max_length=50, unique=True, help_text="Stock Keeping Unit")
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, related_name='products')
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    unit = models.CharField(max_length=20, default='pcs', help_text="unité de mesure")
    reorder_point = models.PositiveIntegerField(default=10, help_text="Seuil déclenchant une alerte")
    reorder_quantity = models.PositiveIntegerField(default=50, help_text="Quantité à recommander")
    lead_time_days = models.PositiveIntegerField(default=7, help_text="Délai fournisseur en jours")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f"{self.sku} - {self.name}"


class StockItem(models.Model):
    """Stock d'un produit dans un entrepôt donné"""
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='stock_items')
    warehouse = models.ForeignKey(Warehouse, on_delete=models.CASCADE, related_name='stock_items')
    quantity = models.IntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('product', 'warehouse')
        ordering = ['product__name']

    def __str__(self):
        return f"{self.product.sku} @ {self.warehouse.name} : {self.quantity}"

    @property
    def is_below_reorder_point(self):
        return self.quantity <= self.product.reorder_point

    @property
    def status(self):
        if self.quantity == 0:
            return 'out_of_stock'
        if self.is_below_reorder_point:
            return 'critical'
        if self.quantity <= self.product.reorder_point * 1.5:
            return 'low'
        return 'ok'


class StockMovement(models.Model):
    """Historique de tous les mouvements de stock"""
    MOVEMENT_TYPES = [
        ('in', 'Entrée'),
        ('out', 'Sortie'),
        ('transfer', 'Transfert'),
        ('adjustment', 'Ajustement'),
        ('loss', 'Perte'),
    ]

    stock_item = models.ForeignKey(StockItem, on_delete=models.CASCADE, related_name='movements')
    movement_type = models.CharField(max_length=20, choices=MOVEMENT_TYPES)
    quantity = models.IntegerField(help_text="Positif = entrée, négatif = sortie")
    quantity_before = models.IntegerField()
    quantity_after = models.IntegerField()
    reference = models.CharField(max_length=100, blank=True, help_text="Numéro de commande ou bon de livraison")
    note = models.TextField(blank=True)
    performed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.movement_type} {self.quantity} x {self.stock_item.product.sku} ({self.created_at.date()})"

    def save(self, *args, **kwargs):
        # Met à jour le stock après chaque mouvement
        super().save(*args, **kwargs)
        self.stock_item.quantity = self.quantity_after
        self.stock_item.save(update_fields=['quantity', 'updated_at'])
