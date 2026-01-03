"""WebSocket connection management."""

import json
import asyncio
from typing import Dict, Optional
from fastapi import WebSocket
from dataclasses import dataclass, field
from .session_manager import session_manager


@dataclass
class DeviceConnection:
    """Represents a connected device."""
    websocket: WebSocket
    device_type: str  # "sender" or "receiver"
    session_id: str


class ConnectionManager:
    """Manages WebSocket connections for all sessions."""

    def __init__(self):
        # session_id -> {device_type: WebSocket}
        self.connections: Dict[str, Dict[str, WebSocket]] = {}
        self._lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket, session_id: str, device_type: str) -> bool:
        """
        Accept a new WebSocket connection.
        Returns True if successful, False otherwise.
        """
        # Validate session
        if not session_manager.validate_session(session_id):
            await websocket.close(code=4001, reason="Invalid session")
            return False

        # Validate device type
        if device_type not in ("sender", "receiver"):
            await websocket.close(code=4002, reason="Invalid device type")
            return False

        await websocket.accept()

        async with self._lock:
            if session_id not in self.connections:
                self.connections[session_id] = {}

            # Disconnect existing connection of same type if any
            existing = self.connections[session_id].get(device_type)
            if existing:
                try:
                    await existing.close(code=4003, reason="Replaced by new connection")
                except Exception:
                    pass

            self.connections[session_id][device_type] = websocket
            session_manager.update_connection(session_id, device_type, True)

        # Notify both devices of connection status
        await self.broadcast_status(session_id)
        return True

    async def disconnect(self, session_id: str, device_type: str):
        """Handle device disconnection."""
        async with self._lock:
            if session_id in self.connections:
                self.connections[session_id].pop(device_type, None)
                session_manager.update_connection(session_id, device_type, False)

                # Clean up empty sessions
                if not self.connections[session_id]:
                    del self.connections[session_id]

        # Notify remaining device
        await self.broadcast_status(session_id)

    async def broadcast_status(self, session_id: str):
        """Broadcast connection status to all devices in a session."""
        status = session_manager.get_session_status(session_id)
        if status is None:
            return

        message = {
            "type": "connection_status",
            **status
        }

        await self.broadcast_to_session(session_id, message)

    async def broadcast_to_session(self, session_id: str, message: dict, exclude: str = None):
        """Send a message to all devices in a session."""
        connections = self.connections.get(session_id, {})

        for device_type, websocket in list(connections.items()):
            if exclude and device_type == exclude:
                continue

            try:
                await websocket.send_json(message)
            except Exception:
                # Connection might be dead, will be cleaned up
                pass

    async def send_to_device(self, session_id: str, device_type: str, message: dict) -> bool:
        """Send a message to a specific device."""
        connections = self.connections.get(session_id, {})
        websocket = connections.get(device_type)

        if websocket is None:
            return False

        try:
            await websocket.send_json(message)
            return True
        except Exception:
            return False

    async def handle_message(self, session_id: str, sender_type: str, data: dict):
        """Handle an incoming WebSocket message."""
        message_type = data.get("type")

        if message_type == "image_transfer":
            # Forward image from sender to receiver
            await self._handle_image_transfer(session_id, sender_type, data)

        elif message_type == "ping":
            # Respond with pong (keep-alive)
            await self.send_to_device(session_id, sender_type, {"type": "pong"})

        elif message_type == "gesture_state":
            # Optional: sync gesture states between devices
            target = "receiver" if sender_type == "sender" else "sender"
            await self.send_to_device(session_id, target, data)

    async def _handle_image_transfer(self, session_id: str, sender_type: str, data: dict):
        """Handle image transfer from sender to receiver."""
        if sender_type != "sender":
            return

        # Forward to receiver
        receiver_message = {
            "type": "incoming_image",
            "image_data": data.get("image_data"),
            "filename": data.get("filename", "image.jpg"),
            "timestamp": data.get("timestamp")
        }

        success = await self.send_to_device(session_id, "receiver", receiver_message)

        # Confirm to sender
        if success:
            await self.send_to_device(session_id, "sender", {
                "type": "transfer_complete",
                "success": True,
                "timestamp": data.get("timestamp")
            })
        else:
            await self.send_to_device(session_id, "sender", {
                "type": "transfer_failed",
                "error": "Receiver not connected",
                "timestamp": data.get("timestamp")
            })

    def get_connection_count(self, session_id: str) -> int:
        """Get number of connected devices in a session."""
        return len(self.connections.get(session_id, {}))


# Global connection manager instance
connection_manager = ConnectionManager()
