"""Input validation utilities."""

import re
from ..config import config


def validate_image_data(data: str) -> tuple[bool, str]:
    """
    Validate base64 image data.
    Returns (is_valid, error_message).
    """
    if not data:
        return False, "No image data provided"

    if not data.startswith("data:image/"):
        return False, "Invalid image format - must be base64 data URL"

    # Extract MIME type
    mime_match = re.match(r"data:(image/\w+);base64,", data)
    if not mime_match:
        return False, "Invalid image data format"

    mime_type = mime_match.group(1)
    if mime_type not in config.ALLOWED_IMAGE_TYPES:
        return False, f"Unsupported image type: {mime_type}"

    # Check approximate size (base64 is ~33% larger than binary)
    base64_data = data.split(",", 1)[1] if "," in data else ""
    estimated_size = len(base64_data) * 3 / 4

    if estimated_size > config.MAX_FILE_SIZE:
        return False, f"Image too large (max {config.MAX_FILE_SIZE // (1024*1024)}MB)"

    return True, ""


def sanitize_filename(filename: str) -> str:
    """Sanitize filename for safe storage."""
    if not filename:
        return "image.jpg"

    # Remove path separators
    filename = filename.replace("/", "_").replace("\\", "_")

    # Remove special characters
    filename = re.sub(r'[<>:"|?*]', "", filename)

    # Limit length
    max_length = 255
    if len(filename) > max_length:
        name_parts = filename.rsplit(".", 1)
        if len(name_parts) == 2:
            name, ext = name_parts
            filename = name[:max_length - len(ext) - 1] + "." + ext
        else:
            filename = filename[:max_length]

    return filename or "image.jpg"


def validate_session_id(session_id: str) -> bool:
    """Validate session ID format."""
    if not session_id:
        return False
    # Session IDs should be URL-safe base64 (alphanumeric + - _)
    return bool(re.match(r"^[A-Za-z0-9_-]{16,32}$", session_id))
