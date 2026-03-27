# Supply Chain Management — UC1 : Suivi Temps Réel des Stocks

Stack : Django 4.x + Django REST Framework + Django Channels · Angular 18+ · PostgreSQL · Redis · Docker

---

## Lancement rapide (Docker)

```bash
# 1. Cloner / copier le projet
cd supply_chain_project

# 2. Lancer tous les services
docker-compose up --build

# 3. Dans un autre terminal, charger les données de démo
docker exec sc_backend python manage.py seed_data
```

L'application est disponible sur :
- Frontend Angular  →  http://localhost:4200
- API Django        →  http://localhost:8000/api/
- Admin Django      →  http://localhost:8000/admin  (admin / admin123)

---

## Lancement sans Docker (développement local)

### Backend

```bash
cd backend

# Créer l'environnement virtuel
python -m venv venv
source venv/bin/activate        # Linux/Mac
# venv\Scripts\activate         # Windows

# Installer les dépendances
pip install -r requirements.txt

# Variables d'environnement
export DEBUG=True
export DATABASE_URL=postgresql://sc_user:sc_password@localhost:5432/supply_chain_db
export REDIS_URL=redis://localhost:6379

# Migrations et données de démo
python manage.py migrate
python manage.py seed_data

# Lancer le serveur ASGI (WebSocket + HTTP)
daphne -b 0.0.0.0 -p 8000 config.asgi:application
```

### Frontend

```bash
cd frontend

npm install
ng serve
```

---

## Structure du projet

```
supply_chain_project/
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   ├── manage.py
│   ├── requirements.txt
│   ├── config/
│   │   ├── settings.py       ← Configuration Django
│   │   ├── urls.py           ← Routes principales
│   │   └── asgi.py           ← WebSocket (Channels)
│   └── apps/
│       ├── stocks/           ← UC1 : modèles + API REST + WebSocket
│       │   ├── models.py     ← Warehouse, Product, StockItem, StockMovement
│       │   ├── serializers.py
│       │   ├── views.py      ← ViewSets DRF
│       │   └── urls.py
│       ├── orders/           ← UC3 (prochain module)
│       ├── ml/               ← UC2 (prédiction ML)
│       └── websocket/        ← Consumers Channels
│           ├── consumers.py  ← StockConsumer
│           ├── routing.py
│           └── middleware.py ← JWT over WS
└── frontend/
    └── src/app/
        ├── services/
        │   ├── stock.service.ts   ← HTTP + WebSocket
        │   └── auth.service.ts    ← JWT login/logout
        ├── interceptors/
        │   └── auth.interceptor.ts
        ├── pages/
        │   ├── dashboard/    ← À créer (prochaine étape)
        │   ├── stocks/       ← À créer
        │   └── login/        ← À créer
        └── app.routes.ts
```

---

## Endpoints API disponibles

| Méthode | URL | Description |
|---------|-----|-------------|
| POST | /api/auth/login/ | Obtenir token JWT |
| GET | /api/stocks/warehouses/ | Liste des entrepôts |
| GET | /api/stocks/warehouses/{id}/stocks/ | Stocks d'un entrepôt |
| GET | /api/stocks/products/ | Liste des produits |
| GET | /api/stocks/items/ | Niveaux de stock |
| GET | /api/stocks/items/alerts/ | Stocks sous le seuil |
| POST | /api/stocks/movements/ | Créer un mouvement de stock |
| GET | /api/stocks/dashboard/summary/ | KPIs globaux |
| WS  | ws://localhost:8000/ws/stocks/?token=JWT | Flux temps réel |

---

## Prochaines étapes

- [ ] Composants Angular : dashboard, stock table, alertes
- [ ] UC2 : modèle ML de prédiction de rupture (LSTM)
- [ ] UC3 : gestion des commandes fournisseurs
