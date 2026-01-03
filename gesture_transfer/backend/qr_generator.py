"""QR code generation for easy mobile connection."""

import io
import qrcode
from qrcode.image.styledpil import StyledPilImage
from qrcode.image.styles.moduledrawers import RoundedModuleDrawer


def generate_qr_code(url: str, size: int = 300) -> bytes:
    """
    Generate a QR code image for the given URL.

    Args:
        url: The URL to encode in the QR code
        size: The size of the QR code image in pixels

    Returns:
        PNG image data as bytes
    """
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=2,
    )

    qr.add_data(url)
    qr.make(fit=True)

    # Create styled QR code with rounded modules
    img = qr.make_image(
        image_factory=StyledPilImage,
        module_drawer=RoundedModuleDrawer()
    )

    # Resize to desired size
    img = img.resize((size, size))

    # Convert to bytes
    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    buffer.seek(0)

    return buffer.getvalue()


def generate_connection_url(host: str, port: int, session_id: str, device_type: str = "sender", protocol: str = "https") -> str:
    """
    Generate the connection URL for a device.

    Args:
        host: Server host/IP address
        port: Server port
        session_id: The pairing session ID
        device_type: Type of device connecting ("sender" or "receiver")
        protocol: HTTP or HTTPS protocol (default: https for camera access)

    Returns:
        Full URL for the device to connect
    """
    return f"{protocol}://{host}:{port}/{device_type}.html?session={session_id}"


def generate_connection_qr(host: str, port: int, session_id: str, protocol: str = "https") -> bytes:
    """
    Generate a QR code for mobile device connection.

    Args:
        host: Server host/IP address
        port: Server port
        session_id: The pairing session ID
        protocol: HTTP or HTTPS protocol (default: https for camera access)

    Returns:
        PNG image data as bytes
    """
    url = generate_connection_url(host, port, session_id, "sender", protocol)
    return generate_qr_code(url)
