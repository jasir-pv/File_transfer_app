"""Server configuration settings."""

class Config:
    # Server settings
    HOST = "0.0.0.0"
    PORT = 8000

    # Session settings
    SESSION_TIMEOUT = 1800  # 30 minutes

    # File transfer settings
    MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB
    ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"]

    # WebSocket settings
    WS_HEARTBEAT_INTERVAL = 30  # seconds

    # Rate limiting
    MAX_REQUESTS_PER_MINUTE = 60


config = Config()
