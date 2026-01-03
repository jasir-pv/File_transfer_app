# Gesture Transfer

Transfer images between mobile and laptop using hand pinch gestures powered by MediaPipe Hands.
    
## Features

- **Hand Gesture Control**: Use natural pinch gestures (thumb + index finger) to pick and send images
- **Local Network Only**: Works entirely on your local network - no cloud, no internet required
- **Real-time Detection**: MediaPipe Hands provides smooth 30fps hand tracking
- **Visual Feedback**: See hand landmarks and gesture states on screen
- **Audio Feedback**: Sound effects for pick, drop, and connection events
- **QR Code Connection**: Scan QR code from phone to connect instantly
- **Browser-based**: No app installation needed - works in any modern browser

## Requirements

- Python 3.8+
- Modern web browser (Chrome, Firefox, Edge, Safari)
- Webcam/camera on both devices
- Same local network (WiFi or hotspot)

## Quick Start

### 1. Install Dependencies

```bash
cd gesture_transfer
pip install -r backend/requirements.txt
```

### 2. Start the Server

**Windows:**
```bash
scripts\start_server.bat
```

**macOS/Linux:**
```bash
chmod +x scripts/start_server.sh
./scripts/start_server.sh
```

**Or manually:**
```bash
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

### 3. Connect Devices

1. **On your laptop**: Open `http://localhost:8000` → Click "Receiver"
2. **On your phone**: Open the Network URL shown (e.g., `http://192.168.1.100:8000`) → Click "Sender"
3. Scan the QR code displayed on laptop, or enter the Session ID manually

### 4. Transfer Images

1. Select an image from your phone's gallery
2. Show your hand to the camera
3. **Pinch** (touch thumb to index finger) to pick up the image
4. **Release** pinch to send the image to laptop
5. On laptop, **pinch** to accept and download the image

## How It Works

### Architecture

```
Phone (Sender)                     Laptop (Receiver)
     │                                    │
     │    ┌──────────────────────┐        │
     ├───►│  FastAPI + WebSocket │◄───────┤
     │    │  (Local Server)      │        │
     │    └──────────────────────┘        │
     │                                    │
     ▼                                    ▼
┌─────────────┐                    ┌─────────────┐
│ Hand Detect │                    │ Hand Detect │
│ + Gestures  │                    │ + Gestures  │
└─────────────┘                    └─────────────┘
```

### Pinch Detection

Uses MediaPipe hand landmarks to calculate distance between:
- **THUMB_TIP** (landmark 4)
- **INDEX_FINGER_TIP** (landmark 8)

When distance < 0.06 (normalized) → Pinch detected
When distance > 0.10 (normalized) → Pinch released

## Project Structure

```
gesture_transfer/
├── backend/
│   ├── main.py                 # FastAPI server
│   ├── websocket_manager.py    # WebSocket handling
│   ├── session_manager.py      # Device pairing
│   ├── qr_generator.py         # QR code generation
│   └── requirements.txt
├── frontend/
│   ├── index.html              # Landing page
│   ├── sender.html             # Mobile UI
│   ├── receiver.html           # Desktop UI
│   ├── js/
│   │   ├── hand-detector.js    # MediaPipe wrapper
│   │   ├── gesture-recognizer.js # Pinch detection
│   │   ├── ui-renderer.js      # Canvas drawing
│   │   └── ...
│   └── css/
│       ├── main.css
│       ├── sender.css
│       └── receiver.css
└── scripts/
    ├── start_server.bat
    ├── start_server.sh
    └── download_models.py
```

## Configuration

Edit `backend/config.py` to customize:

```python
HOST = "0.0.0.0"      # Server host
PORT = 8000           # Server port
MAX_FILE_SIZE = 10MB  # Maximum image size
SESSION_TIMEOUT = 30m # Session expiry
```

## Troubleshooting

### Camera not working
- Ensure browser has camera permission
- Check if another app is using the camera
- Try refreshing the page

### Devices not connecting
- Ensure both devices are on the same network
- Check firewall isn't blocking port 8000
- Try using the IP address instead of hostname

### Gestures not detected
- Ensure good lighting
- Keep hand within camera frame
- Move hand closer to camera

### Images not transferring
- Check connection status shows "Connected"
- Ensure image file is under 10MB
- Check browser console for errors

## Performance Tips

- Use good lighting for better hand detection
- Keep hand steady when pinching
- Close other camera-using apps
- Use WiFi instead of mobile hotspot for faster transfer

## License

MIT License - Feel free to use and modify.

## Credits

- [MediaPipe](https://mediapipe.dev/) - Hand detection ML model
- [FastAPI](https://fastapi.tiangolo.com/) - Python web framework
- [jsQR](https://github.com/cozmo/jsQR) - QR code scanning
