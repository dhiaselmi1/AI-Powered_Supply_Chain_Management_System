from django.urls import path
from .consumers import StockConsumer, OrderConsumer

websocket_urlpatterns = [
    path('ws/stocks/', StockConsumer.as_asgi()),
    path('ws/orders/', OrderConsumer.as_asgi()),


]
