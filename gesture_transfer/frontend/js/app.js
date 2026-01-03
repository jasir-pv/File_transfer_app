/**
 * Main application entry point.
 * Coordinates all modules for the gesture transfer application.
 */

// Application state
const AppState = {
    INITIALIZING: "initializing",
    WAITING_CONNECTION: "waiting_connection",
    CONNECTED: "connected",
    SELECTING_IMAGE: "selecting_image",
    HOLDING_IMAGE: "holding_image",
    TRANSFERRING: "transferring",
    RECEIVING: "receiving",
    ERROR: "error"
};

/**
 * Base application class with shared functionality.
 */
class GestureTransferApp {
    constructor(deviceType) {
        this.deviceType = deviceType; // "sender" or "receiver"
        this.state = AppState.INITIALIZING;

        // Core modules
        this.handDetector = new HandDetector();
        this.gestureRecognizer = new GestureRecognizer();
        this.audioFeedback = new AudioFeedback();
        this.wsClient = new WebSocketClient();
        this.connectionManager = new ConnectionManager();

        // DOM elements (to be set in subclass)
        this.video = null;
        this.canvas = null;
        this.uiRenderer = null;

        // Detection loop
        this.isRunning = false;
        this.lastFrameTime = 0;
        this.frameSkip = 0;
        this.targetFPS = 30;
    }

    /**
     * Initialize the application.
     */
    async initialize() {
        try {
            this.updateStatus("Initializing...");

            // Initialize audio (generates synthetic sounds)
            await this.audioFeedback.initialize();

            // Initialize hand detector
            this.updateStatus("Loading hand detection model...");
            await this.handDetector.initialize();

            // Setup UI renderer
            if (this.canvas) {
                this.uiRenderer = new UIRenderer(this.canvas);
            }

            // Setup gesture callbacks
            this.setupGestureCallbacks();

            // Setup WebSocket callbacks
            this.setupWebSocketCallbacks();

            this.state = AppState.WAITING_CONNECTION;
            this.updateStatus("Ready to connect");

            return true;

        } catch (error) {
            console.error("Initialization failed:", error);
            this.state = AppState.ERROR;
            this.updateStatus(`Error: ${error.message}`);
            return false;
        }
    }

    /**
     * Setup gesture detection callbacks (to be overridden).
     */
    setupGestureCallbacks() {
        // Override in subclass
    }

    /**
     * Setup WebSocket callbacks.
     */
    setupWebSocketCallbacks() {
        this.wsClient.onConnect = () => {
            console.log("Connected to server");
            this.audioFeedback.playConnect();
        };

        this.wsClient.onDisconnect = () => {
            console.log("Disconnected from server");
            this.state = AppState.WAITING_CONNECTION;
            this.updateStatus("Disconnected");
            this.connectionManager.handleDisconnect();
        };

        this.wsClient.onConnectionStatus = (status) => {
            this.connectionManager.updateStatus(status);

            if (status.ready) {
                this.state = AppState.CONNECTED;
                this.updateStatus("Connected - Ready for transfer");
            } else {
                this.updateStatus("Waiting for other device...");
            }
        };

        this.wsClient.onError = (error) => {
            console.error("WebSocket error:", error);
            this.updateStatus(`Connection error: ${error.message}`);
        };
    }

    /**
     * Start the camera with multiple fallback attempts.
     */
    async startCamera(facingMode = "user") {
        this.updateStatus("Requesting camera access...");

        // Check if mediaDevices is available
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            console.error('mediaDevices not available');
            this.updateStatus("Camera API not available. Check HTTPS connection.");
            return false;
        }

        // Try multiple camera configurations for better compatibility
        const cameraAttempts = [
            { video: { facingMode: facingMode, width: { ideal: 640 }, height: { ideal: 480 } } },
            { video: { facingMode: { exact: facingMode }, width: 640, height: 480 } },
            { video: { facingMode: facingMode === 'user' ? 'environment' : 'user', width: 640, height: 480 } },
            { video: { width: 640, height: 480 } },
            { video: true }
        ];

        let stream = null;
        let lastError = null;

        for (const constraints of cameraAttempts) {
            try {
                console.log('Trying camera with:', JSON.stringify(constraints));
                stream = await navigator.mediaDevices.getUserMedia(constraints);
                console.log('Camera opened successfully');
                break;
            } catch (err) {
                console.warn('Camera attempt failed:', err.name, err.message);
                lastError = err;
            }
        }

        if (!stream) {
            console.error('All camera attempts failed:', lastError);
            let errorMsg = "Camera access failed. ";
            if (lastError) {
                if (lastError.name === 'NotAllowedError') {
                    errorMsg += "Permission denied - check browser settings.";
                } else if (lastError.name === 'NotFoundError') {
                    errorMsg += "No camera found.";
                } else if (lastError.name === 'NotReadableError') {
                    errorMsg += "Camera in use by another app.";
                } else {
                    errorMsg += lastError.message;
                }
            }
            this.updateStatus(errorMsg);
            return false;
        }

        try {
            this.video.srcObject = stream;

            // Wait for video metadata to load
            await new Promise((resolve, reject) => {
                this.video.onloadedmetadata = resolve;
                this.video.onerror = (e) => reject(new Error('Video load error'));
                setTimeout(() => resolve(), 3000); // Timeout fallback
            });

            await this.video.play();

            // Resize canvas to match video
            if (this.canvas) {
                this.canvas.width = this.video.videoWidth || 640;
                this.canvas.height = this.video.videoHeight || 480;
            }

            this.updateStatus("Camera ready");
            return true;

        } catch (error) {
            console.error("Video playback error:", error);
            this.updateStatus("Video playback failed: " + error.message);
            return false;
        }
    }

    /**
     * Start the detection loop.
     */
    startDetectionLoop() {
        if (this.isRunning) return;

        this.isRunning = true;
        this.handDetector.start();
        this.processFrame();
    }

    /**
     * Stop the detection loop.
     */
    stopDetectionLoop() {
        this.isRunning = false;
        this.handDetector.stop();
    }

    /**
     * Process a single frame.
     */
    processFrame() {
        if (!this.isRunning) return;

        const now = performance.now();
        const elapsed = now - this.lastFrameTime;
        const frameInterval = 1000 / this.targetFPS;

        // Skip frames if needed for performance
        if (elapsed < frameInterval) {
            requestAnimationFrame(() => this.processFrame());
            return;
        }

        this.lastFrameTime = now;

        if (this.video && this.video.readyState >= 2) {
            // Detect hands
            const results = this.handDetector.processFrame(this.video, now);

            // Clear canvas
            if (this.uiRenderer) {
                this.uiRenderer.clear();
                this.uiRenderer.drawVideoFrame(this.video);
            }

            // Process results
            if (results && results.landmarks) {
                this.handleDetectionResults(results);
            }

            // Update display
            this.render();
        }

        requestAnimationFrame(() => this.processFrame());
    }

    /**
     * Handle detection results (to be overridden).
     */
    handleDetectionResults(results) {
        // Override in subclass
    }

    /**
     * Render the current frame (to be overridden).
     */
    render() {
        // Override in subclass
    }

    /**
     * Connect to a session.
     */
    connect(host, sessionId) {
        this.wsClient.connect(host, sessionId, this.deviceType);
    }

    /**
     * Update status display.
     */
    updateStatus(message) {
        const statusEl = document.getElementById("status");
        if (statusEl) {
            statusEl.textContent = message;
        }
        console.log(`[${this.deviceType}] ${message}`);
    }

    /**
     * Check browser compatibility.
     */
    static checkCompatibility() {
        const missing = [];

        if (!navigator.mediaDevices?.getUserMedia) {
            missing.push("Camera access (getUserMedia)");
        }
        if (!window.WebSocket) {
            missing.push("WebSocket");
        }
        if (!window.AudioContext && !window.webkitAudioContext) {
            missing.push("Web Audio API");
        }

        return {
            compatible: missing.length === 0,
            missing: missing
        };
    }
}

// Export for use in other modules
window.GestureTransferApp = GestureTransferApp;
window.AppState = AppState;
