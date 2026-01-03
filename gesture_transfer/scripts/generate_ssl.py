#!/usr/bin/env python3
"""
Generate self-signed SSL certificates for local HTTPS server.
This is required for camera access on mobile browsers.
"""

import os
import subprocess
import sys
from pathlib import Path


def generate_ssl_certificates():
    """Generate self-signed SSL certificates using OpenSSL or Python."""
    script_dir = Path(__file__).parent
    project_dir = script_dir.parent
    ssl_dir = project_dir / "ssl"

    # Create ssl directory
    ssl_dir.mkdir(parents=True, exist_ok=True)

    cert_file = ssl_dir / "cert.pem"
    key_file = ssl_dir / "key.pem"

    if cert_file.exists() and key_file.exists():
        print("SSL certificates already exist:")
        print(f"  Certificate: {cert_file}")
        print(f"  Private Key: {key_file}")
        return True

    print("=" * 50)
    print("  Generating SSL Certificates")
    print("=" * 50)
    print()

    # Try using Python's cryptography library first
    try:
        from cryptography import x509
        from cryptography.x509.oid import NameOID
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import rsa
        from cryptography.hazmat.primitives import serialization
        from datetime import datetime, timedelta
        import ipaddress

        print("Using Python cryptography library...")

        # Generate private key
        private_key = rsa.generate_private_key(
            public_exponent=65537,
            key_size=2048,
        )

        # Get local IPs for Subject Alternative Names
        local_ips = []
        try:
            import socket
            hostname = socket.gethostname()
            local_ip = socket.gethostbyname(hostname)
            local_ips.append(local_ip)
        except:
            pass

        # Build certificate
        subject = issuer = x509.Name([
            x509.NameAttribute(NameOID.COUNTRY_NAME, "US"),
            x509.NameAttribute(NameOID.STATE_OR_PROVINCE_NAME, "Local"),
            x509.NameAttribute(NameOID.LOCALITY_NAME, "Local"),
            x509.NameAttribute(NameOID.ORGANIZATION_NAME, "Gesture Transfer"),
            x509.NameAttribute(NameOID.COMMON_NAME, "localhost"),
        ])

        # Build SAN list
        san_list = [
            x509.DNSName("localhost"),
            x509.IPAddress(ipaddress.IPv4Address("127.0.0.1")),
        ]
        for ip in local_ips:
            try:
                san_list.append(x509.IPAddress(ipaddress.IPv4Address(ip)))
            except:
                pass

        # Add common local network ranges
        for i in range(1, 255):
            san_list.append(x509.IPAddress(ipaddress.IPv4Address(f"192.168.1.{i}")))

        cert = (
            x509.CertificateBuilder()
            .subject_name(subject)
            .issuer_name(issuer)
            .public_key(private_key.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(datetime.utcnow())
            .not_valid_after(datetime.utcnow() + timedelta(days=365))
            .add_extension(
                x509.SubjectAlternativeName(san_list),
                critical=False,
            )
            .sign(private_key, hashes.SHA256())
        )

        # Write certificate
        with open(cert_file, "wb") as f:
            f.write(cert.public_bytes(serialization.Encoding.PEM))

        # Write private key
        with open(key_file, "wb") as f:
            f.write(private_key.private_bytes(
                encoding=serialization.Encoding.PEM,
                format=serialization.PrivateFormat.TraditionalOpenSSL,
                encryption_algorithm=serialization.NoEncryption()
            ))

        print(f"Certificate generated: {cert_file}")
        print(f"Private key generated: {key_file}")
        print()
        print("=" * 50)
        print("  SSL Certificates Ready!")
        print("=" * 50)
        return True

    except ImportError:
        print("cryptography library not installed.")
        print("Installing cryptography...")
        subprocess.run([sys.executable, "-m", "pip", "install", "cryptography"], check=True)
        print("\nPlease run this script again.")
        return False

    except Exception as e:
        print(f"Error generating certificates: {e}")
        return False


if __name__ == "__main__":
    success = generate_ssl_certificates()
    if success:
        print("\nYou can now start the server with HTTPS:")
        print("  python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --ssl-keyfile ssl/key.pem --ssl-certfile ssl/cert.pem")
    sys.exit(0 if success else 1)
