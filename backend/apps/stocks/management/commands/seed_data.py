from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from apps.stocks.models import Warehouse, Category, Product, StockItem, StockMovement
from decimal import Decimal


class Command(BaseCommand):
    help = 'Génère des données de démonstration pour UC1 + UC3'

    def handle(self, *args, **kwargs):
        self.stdout.write('Création des données de démo...')

        # ── Utilisateur admin ────────────────────────────────────────
        if not User.objects.filter(username='admin').exists():
            User.objects.create_superuser('admin', 'admin@sc.com', 'admin123')
            self.stdout.write(self.style.SUCCESS('  Utilisateur admin créé (admin / admin123)'))

        # ── Entrepôts ────────────────────────────────────────────────
        warehouses_data = [
            {
                'name': 'Tunis Central',
                'location': 'Tunis, Zone Industrielle La Charguia',
                'latitude': Decimal('36.8424'),
                'longitude': Decimal('10.1953'),
                'capacity': 5000,
            },
            {
                'name': 'Sfax Sud',
                'location': 'Sfax, Route de Gabès km 7',
                'latitude': Decimal('34.7125'),
                'longitude': Decimal('10.7603'),
                'capacity': 3000,
            },
            {
                'name': 'Sousse Port',
                'location': 'Sousse, Zone Portuaire',
                'latitude': Decimal('35.8256'),
                'longitude': Decimal('10.6369'),
                'capacity': 2500,
            },
            {
                'name': 'Bizerte Nord',
                'location': 'Bizerte, Zone Franche',
                'latitude': Decimal('37.2744'),
                'longitude': Decimal('9.8739'),
                'capacity': 1800,
            },
            {
                'name': 'Gabes Chimique',
                'location': 'Gabès, Pôle Industriel',
                'latitude': Decimal('33.8838'),
                'longitude': Decimal('10.0982'),
                'capacity': 2000,
            },
        ]

        warehouses = []
        for w in warehouses_data:
            obj, created = Warehouse.objects.get_or_create(
                name=w['name'], defaults=w
            )
            if not created:
                for k, v in w.items():
                    setattr(obj, k, v)
                obj.save()
            warehouses.append(obj)
        self.stdout.write(f'  {len(warehouses)} entrepôts créés/mis à jour')

        # ── Catégories ───────────────────────────────────────────────
        categories_data = [
            'Électronique',
            'Alimentaire',
            'Matières premières',
            'Emballage',
            'Chimique',
        ]
        categories = []
        for c in categories_data:
            obj, _ = Category.objects.get_or_create(name=c)
            categories.append(obj)

        # ── Produits ─────────────────────────────────────────────────
        products_data = [
            {'sku': 'ELEC-001', 'name': 'Écran LCD 24"',        'unit_price': 299.99, 'reorder_point': 5,   'reorder_quantity': 20,  'category_idx': 0},
            {'sku': 'ELEC-002', 'name': 'Clavier mécanique',    'unit_price': 89.99,  'reorder_point': 10,  'reorder_quantity': 40,  'category_idx': 0},
            {'sku': 'ELEC-003', 'name': 'Câble HDMI 2m',        'unit_price': 12.50,  'reorder_point': 30,  'reorder_quantity': 100, 'category_idx': 0},
            {'sku': 'ALIM-001', 'name': 'Huile olive 1L',       'unit_price': 12.50,  'reorder_point': 50,  'reorder_quantity': 200, 'category_idx': 1},
            {'sku': 'ALIM-002', 'name': 'Farine T65 5kg',       'unit_price': 4.80,   'reorder_point': 100, 'reorder_quantity': 500, 'category_idx': 1},
            {'sku': 'ALIM-003', 'name': 'Concentré tomate 1kg', 'unit_price': 3.20,   'reorder_point': 80,  'reorder_quantity': 300, 'category_idx': 1},
            {'sku': 'MAT-001',  'name': 'Acier inox 2mm',       'unit_price': 45.00,  'reorder_point': 20,  'reorder_quantity': 80,  'category_idx': 2},
            {'sku': 'MAT-002',  'name': 'Aluminium brut 1kg',   'unit_price': 8.50,   'reorder_point': 40,  'reorder_quantity': 150, 'category_idx': 2},
            {'sku': 'EMB-001',  'name': 'Carton 30×20',         'unit_price': 0.45,   'reorder_point': 500, 'reorder_quantity': 2000,'category_idx': 3},
            {'sku': 'EMB-002',  'name': 'Film étirable 500m',   'unit_price': 18.00,  'reorder_point': 20,  'reorder_quantity': 80,  'category_idx': 3},
            {'sku': 'CHI-001',  'name': 'Acide phosphorique',   'unit_price': 62.00,  'reorder_point': 10,  'reorder_quantity': 40,  'category_idx': 4},
            {'sku': 'CHI-002',  'name': 'Soude caustique 25kg', 'unit_price': 35.00,  'reorder_point': 15,  'reorder_quantity': 60,  'category_idx': 4},
        ]

        products = []
        for p in products_data:
            obj, _ = Product.objects.get_or_create(
                sku=p['sku'],
                defaults={
                    'name':             p['name'],
                    'unit_price':       p['unit_price'],
                    'reorder_point':    p['reorder_point'],
                    'reorder_quantity': p['reorder_quantity'],
                    'category':         categories[p['category_idx']],
                }
            )
            products.append(obj)
        self.stdout.write(f'  {len(products)} produits créés')

        # ── Stock items ──────────────────────────────────────────────
        # Quantités : certaines OK, certaines critiques, certaines en rupture
        # Colonnes : Tunis | Sfax | Sousse | Bizerte | Gabes
        quantity_map = [
            [  8,  45,   0,  12,   3],   # ELEC-001
            [120,   4,  60,   0,  25],   # ELEC-002
            [300, 200,   8,  90,  50],   # ELEC-003
            [200,  30, 150,  60,   4],   # ALIM-001
            [450, 110,  80, 200,  15],   # ALIM-002
            [ 90,  60,  40,   0,  25],   # ALIM-003
            [ 25,  18,   5,  30,  12],   # MAT-001
            [ 80,   3,  60,  50,  20],   # MAT-002
            [600, 300, 400, 100, 200],   # EMB-001
            [ 18,  12,  25,   8,   0],   # EMB-002
            [  5,   0,  12,   3,   8],   # CHI-001
            [ 20,  16,   8,   0,  12],   # CHI-002
        ]

        admin_user = User.objects.get(username='admin')
        created_count = 0
        for i, product in enumerate(products):
            for j, warehouse in enumerate(warehouses):
                qty = quantity_map[i][j] if i < len(quantity_map) and j < len(quantity_map[i]) else 0
                stock_item, created = StockItem.objects.get_or_create(
                    product=product,
                    warehouse=warehouse,
                    defaults={'quantity': qty}
                )
                if created:
                    created_count += 1
                    if qty > 0:
                        StockMovement.objects.create(
                            stock_item=stock_item,
                            movement_type='in',
                            quantity=qty,
                            quantity_before=0,
                            quantity_after=qty,
                            reference='INIT-2025',
                            note='Stock initial',
                            performed_by=admin_user,
                        )

        self.stdout.write(f'  {created_count} entrées de stock créées')

        # ── Fournisseurs (UC3) ───────────────────────────────────────
        from apps.orders.models import Supplier
        suppliers_data = [
            {
                'name': 'TechSupply Tunisie',
                'contact_name': 'Mohamed Ben Ali',
                'email': 'contact@techsupply.tn',
                'phone': '+216 71 234 567',
                'performance_score': Decimal('94.5'),
            },
            {
                'name': 'AgroImport SARL',
                'contact_name': 'Fatma Trabelsi',
                'email': 'commandes@agroimport.tn',
                'phone': '+216 74 890 123',
                'performance_score': Decimal('87.0'),
            },
            {
                'name': 'MatPro Industries',
                'contact_name': 'Karim Mansour',
                'email': 'ventes@matpro.tn',
                'phone': '+216 31 456 789',
                'performance_score': Decimal('91.2'),
            },
        ]
        for s in suppliers_data:
            Supplier.objects.get_or_create(name=s['name'], defaults=s)
        self.stdout.write(f'  {len(suppliers_data)} fournisseurs créés')

        # ── Résumé final ─────────────────────────────────────────────
        self.stdout.write(self.style.SUCCESS('\nDonnées de démo créées avec succès !'))
        self.stdout.write('  → Admin    : http://localhost:8000/admin  (admin / admin123)')
        self.stdout.write('  → Stocks   : http://localhost:8000/api/stocks/')
        self.stdout.write('  → Commandes: http://localhost:8000/api/orders/')
        self.stdout.write('  → GeoJSON  : http://localhost:8000/api/stocks/warehouses/geojson/')