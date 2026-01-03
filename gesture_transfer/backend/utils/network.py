"""Network utility functions for detecting local IP address."""

import socket


def get_local_ip() -> str:
    """
    Get the local IP address of this machine.
    Returns the IP that other devices on the same network can use to connect.
    """
    try:
        # Create a socket and connect to an external address
        # This doesn't actually send data, just determines the local IP
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(0.1)
        # Connect to a public DNS (doesn't actually connect, just routes)
        s.connect(("8.8.8.8", 80))
        local_ip = s.getsockname()[0]
        s.close()
        return local_ip
    except Exception:
        # Fallback: try to get from hostname
        try:
            hostname = socket.gethostname()
            local_ip = socket.gethostbyname(hostname)
            if local_ip.startswith("127."):
                # If we get localhost, try another method
                return "127.0.0.1"
            return local_ip
        except Exception:
            return "127.0.0.1"


def get_all_local_ips() -> list:
    """Get all local IP addresses."""
    ips = []
    try:
        hostname = socket.gethostname()
        ips = socket.gethostbyname_ex(hostname)[2]
        # Filter out localhost
        ips = [ip for ip in ips if not ip.startswith("127.")]
    except Exception:
        pass

    # Always include the primary IP
    primary = get_local_ip()
    if primary not in ips and primary != "127.0.0.1":
        ips.insert(0, primary)

    return ips if ips else ["127.0.0.1"]
