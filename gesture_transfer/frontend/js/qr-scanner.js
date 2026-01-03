/**
 * QR code scanner using the device camera.
 * Uses jsQR library for QR code detection.
 */

class QRScanner {
    constructor() {
        this.video = null;
        this.canvas = null;
        this.ctx = null;
        this.stream = null;
        this.isScanning = false;
        this.animationFrame = null;

        // Callbacks
        this.onScan = null;
        this.onError = null;
    }

    /**
     * Initialize the scanner with video and canvas elements.
     */
    initialize(videoElement, canvasElement) {
        this.video = videoElement;
        this.canvas = canvasElement;
        this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
    }

    /**
     * Start the QR scanner.
     */
    async start() {
        if (this.isScanning) return;

        // Check if jsQR is loaded
        if (typeof jsQR === "undefined") {
            const error = "jsQR library not loaded";
            console.error(error);
            if (this.onError) this.onError(new Error(error));
            return false;
        }

        try {
            // Request camera access
            this.stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: "environment", // Prefer back camera
                    width: { ideal: 640 },
                    height: { ideal: 480 }
                }
            });

            this.video.srcObject = this.stream;
            await this.video.play();

            // Set canvas size
            this.canvas.width = this.video.videoWidth;
            this.canvas.height = this.video.videoHeight;

            this.isScanning = true;
            this.scanFrame();

            return true;

        } catch (error) {
            console.error("Failed to start QR scanner:", error);
            if (this.onError) this.onError(error);
            return false;
        }
    }

    /**
     * Scan a single frame for QR codes.
     */
    scanFrame() {
        if (!this.isScanning) return;

        if (this.video.readyState === this.video.HAVE_ENOUGH_DATA) {
            // Draw video frame to canvas
            this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);

            // Get image data
            const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);

            // Scan for QR code
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: "dontInvert"
            });

            if (code) {
                console.log("QR code detected:", code.data);

                // Draw bounding box
                this.drawBoundingBox(code.location);

                if (this.onScan) {
                    this.onScan(code.data);
                }

                // Stop scanning after successful scan
                this.stop();
                return;
            }
        }

        // Continue scanning
        this.animationFrame = requestAnimationFrame(() => this.scanFrame());
    }

    /**
     * Draw bounding box around detected QR code.
     */
    drawBoundingBox(location) {
        this.ctx.beginPath();
        this.ctx.moveTo(location.topLeftCorner.x, location.topLeftCorner.y);
        this.ctx.lineTo(location.topRightCorner.x, location.topRightCorner.y);
        this.ctx.lineTo(location.bottomRightCorner.x, location.bottomRightCorner.y);
        this.ctx.lineTo(location.bottomLeftCorner.x, location.bottomLeftCorner.y);
        this.ctx.closePath();
        this.ctx.lineWidth = 4;
        this.ctx.strokeStyle = "#00FF00";
        this.ctx.stroke();
    }

    /**
     * Stop the QR scanner.
     */
    stop() {
        this.isScanning = false;

        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }

        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            this.stream = null;
        }

        if (this.video) {
            this.video.srcObject = null;
        }
    }

    /**
     * Parse a scanned URL to extract session info.
     */
    static parseConnectionUrl(url) {
        try {
            const parsed = new URL(url);
            const sessionId = parsed.searchParams.get("session");
            const host = parsed.host;

            if (!sessionId) {
                return null;
            }

            return {
                host: host,
                sessionId: sessionId,
                fullUrl: url
            };

        } catch (error) {
            console.error("Failed to parse URL:", error);
            return null;
        }
    }
}

// Export for use in other modules
window.QRScanner = QRScanner;
