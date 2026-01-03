"""
FastAPI application for Gesture Transfer.
Local-network web application for transferring images using hand gestures.
"""

import os
from pathlib import Path
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Response, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse, JSONResponse, FileResponse
from fastapi.middleware.cors import CORSMiddleware

from .config import config
from .utils.network import get_local_ip, get_all_local_ips
from .session_manager import session_manager
from .websocket_manager import connection_manager
from .qr_generator import generate_connection_qr, generate_connection_url


def get_protocol(request: Request) -> str:
    """Detect if running with HTTPS based on request."""
    # Check X-Forwarded-Proto header (for proxies)
    forwarded_proto = request.headers.get("x-forwarded-proto")
    if forwarded_proto:
        return forwarded_proto
    # Check if request URL uses https
    if request.url.scheme == "https":
        return "https"
    # Default to http
    return "http"

# Get the frontend directory path
BACKEND_DIR = Path(__file__).parent
PROJECT_DIR = BACKEND_DIR.parent
FRONTEND_DIR = PROJECT_DIR / "frontend"

# Create FastAPI app
app = FastAPI(
    title="Gesture Transfer",
    description="Transfer images between devices using hand gestures",
    version="1.0.0"
)

# Add CORS middleware for local network access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for local network
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files
if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")


# ============== HTML Page Routes ==============

@app.get("/", response_class=HTMLResponse)
async def root():
    """Serve the main landing page."""
    index_path = FRONTEND_DIR / "index.html"
    if index_path.exists():
        return FileResponse(index_path)
    return HTMLResponse("<h1>Gesture Transfer</h1><p>Frontend not found. Please build the frontend.</p>")


@app.get("/sender.html", response_class=HTMLResponse)
async def sender_page():
    """Serve the sender (mobile) page."""
    sender_path = FRONTEND_DIR / "sender.html"
    if sender_path.exists():
        return FileResponse(sender_path)
    return HTMLResponse("<h1>Sender page not found</h1>")


@app.get("/receiver.html", response_class=HTMLResponse)
async def receiver_page():
    """Serve the receiver (laptop) page."""
    receiver_path = FRONTEND_DIR / "receiver.html"
    if receiver_path.exists():
        return FileResponse(receiver_path)
    return HTMLResponse("<h1>Receiver page not found</h1>")


# ============== API Routes ==============

@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "healthy", "service": "gesture-transfer"}


@app.get("/api/server-info")
async def get_server_info():
    """Get server information including local IP addresses."""
    local_ip = get_local_ip()
    all_ips = get_all_local_ips()

    return {
        "host": local_ip,
        "port": config.PORT,
        "all_ips": all_ips,
        "url": f"http://{local_ip}:{config.PORT}"
    }


@app.post("/api/session")
async def create_session(request: Request):
    """Create a new pairing session."""
    session_id = session_manager.create_session()
    local_ip = get_local_ip()
    protocol = get_protocol(request)

    return {
        "session_id": session_id,
        "protocol": protocol,
        "server_url": f"{protocol}://{local_ip}:{config.PORT}",
        "sender_url": generate_connection_url(local_ip, config.PORT, session_id, "sender", protocol),
        "receiver_url": generate_connection_url(local_ip, config.PORT, session_id, "receiver", protocol)
    }


@app.get("/api/session/{session_id}")
async def get_session(session_id: str):
    """Get session status."""
    status = session_manager.get_session_status(session_id)

    if status is None:
        return JSONResponse(
            status_code=404,
            content={"error": "Session not found or expired"}
        )

    return status


@app.get("/api/qr/{session_id}")
async def get_qr_code(session_id: str, request: Request):
    """Generate QR code for a session."""
    if not session_manager.validate_session(session_id):
        return JSONResponse(
            status_code=404,
            content={"error": "Session not found or expired"}
        )

    local_ip = get_local_ip()
    protocol = get_protocol(request)
    qr_image = generate_connection_qr(local_ip, config.PORT, session_id, protocol)

    return Response(
        content=qr_image,
        media_type="image/png",
        headers={"Cache-Control": "no-cache"}
    )


# ============== WebSocket Routes ==============

@app.websocket("/ws/{session_id}/{device_type}")
async def websocket_endpoint(websocket: WebSocket, session_id: str, device_type: str):
    """
    WebSocket endpoint for device communication.

    Args:
        session_id: The pairing session ID
        device_type: Either "sender" or "receiver"
    """
    # Connect the device
    connected = await connection_manager.connect(websocket, session_id, device_type)

    if not connected:
        return

    try:
        while True:
            # Receive and handle messages
            data = await websocket.receive_json()
            await connection_manager.handle_message(session_id, device_type, data)

    except WebSocketDisconnect:
        await connection_manager.disconnect(session_id, device_type)

    except Exception as e:
        print(f"WebSocket error: {e}")
        await connection_manager.disconnect(session_id, device_type)


# ============== Startup/Shutdown Events ==============

@app.on_event("startup")
async def startup_event():
    """Run on application startup."""
    local_ip = get_local_ip()
    print("\n" + "=" * 50)
    print("  Gesture Transfer Server Started")
    print("=" * 50)
    print(f"\n  Local URL:    http://localhost:{config.PORT}")
    print(f"  Network URL:  http://{local_ip}:{config.PORT}")
    print(f"\n  Open the Network URL on your mobile device")
    print("  to start transferring images with gestures!")
    print("\n" + "=" * 50 + "\n")


@app.on_event("shutdown")
async def shutdown_event():
    """Run on application shutdown."""
    print("\nGesture Transfer Server stopped.")


# ============== Run directly ==============

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "backend.main:app",
        host=config.HOST,
        port=config.PORT,
        reload=True
    )
