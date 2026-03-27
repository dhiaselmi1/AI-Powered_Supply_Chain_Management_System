from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from apps.stocks.models import Warehouse, Category, Product, StockItem, StockMovement
from decimal import Decimal
import random


class Command(BaseCommand):
    help = 'Génère des données de démonstration pour UC1'

    def handle(self, *args, **kwargs):
        self.stdout.write('Création des données de démo...')

        # Superuser admin
        if not User.objects.filter(username='admin').exists():
            User.objects.create_superuser('admin', 'admin@sc.com', 'admin123')
            self.stdout.write(self.style.SUCCESS('  Utilisateur admin créé (admin / admin123)'))

        # Entrepôts
        warehouses_data = [
            {'name': 'Tunis Central', 'location': 'Tunis', 'latitude': 36.8065, 'longitude': 10.1815, 'capacity': 5000},
            {'name': 'Sfax Sud', 'location': 'Sfax', 'latitude': 34.7406, 'longitude': 10.7603, 'capacity': 3000},
            {'name': 'Sousse Nord', 'location': 'Sousse', 'latitude': 35.8245, 'longitude': 10.6346, 'capacity': 2000},
        ]
        warehouses = []
        for w in warehouses_data:
            obj, _ = Warehouse.objects.get_or_create(name=w['name'], defaults=w)
            warehouses.append(obj)
        self.stdout.write(f'  {len(warehouses)} entrepôts créés')

        # Catégories
        categories_data = ['Électronique', 'Alimentaire', 'Matières premières', 'Emballage']
        categories = []
        for c in categories_data:
            obj, _ = Category.objects.get_or_create(name=c)
            categories.append(obj)

        # Produits
        products_data = [
            {'sku': 'ELEC-001', 'name': 'Écran LCD 24"', 'unit_price': 299.99, 'reorder_point': 5},
            {'sku': 'ELEC-002', 'name': 'Clavier mécanique', 'unit_price': 89.99, 'reorder_point': 10},
            {'sku': 'ALIM-001', 'name': 'Huile olive 1L', 'unit_price': 12.50, 'reorder_point': 50},
            {'sku': 'ALIM-002', 'name': 'Farine T65 5kg', 'unit_price': 4.80, 'reorder_point': 100},
            {'sku': 'MAT-001', 'name': 'Acier inox 2mm', 'unit_price': 45.00, 'reorder_point': 20},
            {'sku': 'EMB-001', 'name': 'Carton 30x20', 'unit_price': 0.45, 'reorder_point': 500},
        ]
        products = []
        for i, p in enumerate(products_data):
            obj, _ = Product.objects.get_or_create(
                sku=p['sku'],
                defaults={**p, 'category': categories[i % len(categories)]}
            )
            products.append(obj)
        self.stdout.write(f'  {len(products)} produits créés')

        # Stock items avec quantités variées (certaines critiques)
        admin_user = User.objects.get(username='admin')
        quantities = [8, 3, 200, 45, 12, 800, 0, 150, 5, 300, 18, 600]
        for i, product in enumerate(products):
            for j, warehouse in enumerate(warehouses):
                qty = quantities[(i * len(warehouses) + j) % len(quantities)]
                stock_item, created = StockItem.objects.get_or_create(
                    product=product,
                    warehouse=warehouse,
                    defaults={'quantity': qty}
                )
                if created and qty > 0:
                    StockMovement.objects.create(
                        stock_item=stock_item,
                        movement_type='in',
                        quantity=qty,
                        quantity_before=0,
                        quantity_after=qty,
                        reference='INIT-001',
                        note='Stock initial',
                        performed_by=admin_user
                    )

        self.stdout.write(self.style.SUCCESS('\nDonnées de démo créées avec succès !'))
        self.stdout.write('  Connecte-toi sur http://localhost:8000/admin avec admin / admin123')
        self.stdout.write('  API disponible sur http://localhost:8000/api/stocks/')
