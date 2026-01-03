"""Session management for device pairing."""

import secrets
import time
from typing import Dict, Optional
from dataclasses import dataclass, field
from .config import config


@dataclass
class Session:
    """Represents a pairing session between sender and receiver."""
    session_id: str
    created_at: float = field(default_factory=time.time)
    sender_connected: bool = False
    receiver_connected: bool = False
    last_activity: float = field(default_factory=time.time)

    def is_expired(self) -> bool:
        """Check if session has expired."""
        return time.time() - self.created_at > config.SESSION_TIMEOUT

    def is_ready(self) -> bool:
        """Check if both devices are connected."""
        return self.sender_connected and self.receiver_connected

    def touch(self):
        """Update last activity timestamp."""
        self.last_activity = time.time()


class SessionManager:
    """Manages device pairing sessions."""

    def __init__(self):
        self.sessions: Dict[str, Session] = {}

    def create_session(self) -> str:
        """Create a new pairing session and return its ID."""
        # Generate cryptographically secure session ID
        session_id = secrets.token_urlsafe(16)

        # Ensure uniqueness (extremely unlikely to collide, but be safe)
        while session_id in self.sessions:
            session_id = secrets.token_urlsafe(16)

        self.sessions[session_id] = Session(session_id=session_id)
        return session_id

    def get_session(self, session_id: str) -> Optional[Session]:
        """Get a session by ID, returns None if not found or expired."""
        session = self.sessions.get(session_id)

        if session is None:
            return None

        if session.is_expired():
            self.remove_session(session_id)
            return None

        return session

    def validate_session(self, session_id: str) -> bool:
        """Check if a session exists and is valid."""
        return self.get_session(session_id) is not None

    def update_connection(self, session_id: str, device_type: str, connected: bool) -> bool:
        """
        Update connection status for a device.
        Returns True if successful, False if session not found.
        """
        session = self.get_session(session_id)
        if session is None:
            return False

        if device_type == "sender":
            session.sender_connected = connected
        elif device_type == "receiver":
            session.receiver_connected = connected
        else:
            return False

        session.touch()
        return True

    def remove_session(self, session_id: str):
        """Remove a session."""
        self.sessions.pop(session_id, None)

    def cleanup_expired(self):
        """Remove all expired sessions."""
        current_time = time.time()
        expired = [
            sid for sid, session in self.sessions.items()
            if current_time - session.created_at > config.SESSION_TIMEOUT
        ]
        for sid in expired:
            del self.sessions[sid]

    def get_session_status(self, session_id: str) -> Optional[dict]:
        """Get connection status for a session."""
        session = self.get_session(session_id)
        if session is None:
            return None

        return {
            "session_id": session_id,
            "sender_connected": session.sender_connected,
            "receiver_connected": session.receiver_connected,
            "ready": session.is_ready(),
            "created_at": session.created_at
        }


# Global session manager instance
session_manager = SessionManager()
