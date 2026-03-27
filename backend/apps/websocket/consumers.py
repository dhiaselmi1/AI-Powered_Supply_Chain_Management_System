import json
from channels.generic.websocket import AsyncWebsocketConsumer


class StockConsumer(AsyncWebsocketConsumer):
    """
    WebSocket consumer pour le suivi temps réel des stocks.
    Angular s'y connecte via ws://localhost:8000/ws/stocks/
    """

    async def connect(self):
        self.group_name = 'stock_updates'
        # Rejoint le groupe de broadcast
        await self.channel_layer.group_add(
            self.group_name,
            self.channel_name
        )
        await self.accept()
        # Envoie un message de confirmation de connexion
        await self.send(text_data=json.dumps({
            'type': 'connection_established',
            'message': 'Connecté au flux de stocks en temps réel'
        }))

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(
            self.group_name,
            self.channel_name
        )

    async def receive(self, text_data):
        """Reçoit un message du client (Angular)"""
        data = json.loads(text_data)
        msg_type = data.get('type')

        if msg_type == 'ping':
            await self.send(text_data=json.dumps({'type': 'pong'}))

    async def stock_update(self, event):
        """
        Reçoit un événement du channel layer et le transmet au client WebSocket.
        Déclenché par StockMovementViewSet._broadcast_stock_update()
        """
        await self.send(text_data=json.dumps({
            'type': 'stock_update',
            'data': event['data']
        }))
