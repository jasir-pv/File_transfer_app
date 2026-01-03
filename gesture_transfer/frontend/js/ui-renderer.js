/**
 * Canvas-based UI renderer for hand landmarks and gesture feedback.
 */

// Hand connections for drawing skeleton
const HAND_CONNECTIONS = [
    // Thumb
    [0, 1], [1, 2], [2, 3], [3, 4],
    // Index finger
    [0, 5], [5, 6], [6, 7], [7, 8],
    // Middle finger
    [5, 9], [9, 10], [10, 11], [11, 12],
    // Ring finger
    [9, 13], [13, 14], [14, 15], [15, 16],
    // Pinky
    [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]
];

class UIRenderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");

        // Default styles
        this.styles = {
            landmark: {
                color: "#FF0000",
                radius: 5,
                strokeColor: "#FFFFFF",
                strokeWidth: 2
            },
            connection: {
                color: "#00FF00",
                lineWidth: 3
            },
            pinchIndicator: {
                activeColor: "#FFD700",
                inactiveColor: "#FFFFFF",
                radius: 20,
                glowColor: "rgba(255, 215, 0, 0.4)"
            },
            heldImage: {
                size: 80,
                borderColor: "#FFD700",
                borderWidth: 3,
                opacity: 0.85
            }
        };

        // Animation state
        this.pulsePhase = 0;
    }

    /**
     * Clear the canvas.
     */
    clear() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    /**
     * Draw video frame to canvas.
     */
    drawVideoFrame(video) {
        this.ctx.drawImage(video, 0, 0, this.canvas.width, this.canvas.height);
    }

    /**
     * Draw hand landmarks as circles.
     */
    drawLandmarks(landmarks, options = {}) {
        const style = { ...this.styles.landmark, ...options };

        landmarks.forEach((landmark, index) => {
            const x = landmark.x * this.canvas.width;
            const y = landmark.y * this.canvas.height;

            // Draw filled circle
            this.ctx.beginPath();
            this.ctx.arc(x, y, style.radius, 0, 2 * Math.PI);
            this.ctx.fillStyle = style.color;
            this.ctx.fill();

            // Draw stroke
            if (style.strokeWidth > 0) {
                this.ctx.strokeStyle = style.strokeColor;
                this.ctx.lineWidth = style.strokeWidth;
                this.ctx.stroke();
            }
        });
    }

    /**
     * Draw connections between landmarks.
     */
    drawConnections(landmarks, options = {}) {
        const style = { ...this.styles.connection, ...options };

        this.ctx.strokeStyle = style.color;
        this.ctx.lineWidth = style.lineWidth;
        this.ctx.lineCap = "round";

        HAND_CONNECTIONS.forEach(([start, end]) => {
            const startLandmark = landmarks[start];
            const endLandmark = landmarks[end];

            if (startLandmark && endLandmark) {
                this.ctx.beginPath();
                this.ctx.moveTo(
                    startLandmark.x * this.canvas.width,
                    startLandmark.y * this.canvas.height
                );
                this.ctx.lineTo(
                    endLandmark.x * this.canvas.width,
                    endLandmark.y * this.canvas.height
                );
                this.ctx.stroke();
            }
        });
    }

    /**
     * Draw complete hand skeleton.
     */
    drawHand(landmarks, isPinching = false) {
        // Draw connections first (behind landmarks)
        this.drawConnections(landmarks, {
            color: isPinching ? "#FFD700" : "#00FF00"
        });

        // Draw landmarks on top
        this.drawLandmarks(landmarks, {
            color: isPinching ? "#FF6600" : "#FF0000"
        });
    }

    /**
     * Draw pinch indicator at the pinch point.
     */
    drawPinchIndicator(pinchPoint, isPinching, confidence = 0) {
        if (!pinchPoint) return;

        const style = this.styles.pinchIndicator;
        const x = pinchPoint.x * this.canvas.width;
        const y = pinchPoint.y * this.canvas.height;

        // Update pulse animation
        this.pulsePhase += 0.1;
        const pulse = Math.sin(this.pulsePhase) * 0.2 + 1;

        const baseRadius = style.radius;
        const radius = isPinching ? baseRadius * pulse : baseRadius * 0.7;
        const color = isPinching ? style.activeColor : style.inactiveColor;

        // Draw outer glow when pinching
        if (isPinching) {
            const gradient = this.ctx.createRadialGradient(x, y, radius, x, y, radius * 2);
            gradient.addColorStop(0, style.glowColor);
            gradient.addColorStop(1, "transparent");

            this.ctx.beginPath();
            this.ctx.arc(x, y, radius * 2, 0, 2 * Math.PI);
            this.ctx.fillStyle = gradient;
            this.ctx.fill();
        }

        // Draw main circle
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, 2 * Math.PI);
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 3;
        this.ctx.stroke();

        // Fill when pinching
        if (isPinching) {
            this.ctx.fillStyle = `${color}88`;
            this.ctx.fill();
        }

        // Draw confidence ring
        if (confidence > 0) {
            this.ctx.beginPath();
            this.ctx.arc(x, y, radius + 8, -Math.PI / 2, -Math.PI / 2 + (2 * Math.PI * confidence));
            this.ctx.strokeStyle = color;
            this.ctx.lineWidth = 2;
            this.ctx.stroke();
        }
    }

    /**
     * Draw held image following pinch point.
     */
    drawHeldImage(imageElement, pinchPoint) {
        if (!pinchPoint || !imageElement) return;

        const style = this.styles.heldImage;
        const x = pinchPoint.x * this.canvas.width;
        const y = pinchPoint.y * this.canvas.height;
        const size = style.size;

        // Save context state
        this.ctx.save();

        // Apply opacity
        this.ctx.globalAlpha = style.opacity;

        // Calculate aspect ratio
        const aspectRatio = imageElement.width / imageElement.height;
        let drawWidth = size;
        let drawHeight = size;

        if (aspectRatio > 1) {
            drawHeight = size / aspectRatio;
        } else {
            drawWidth = size * aspectRatio;
        }

        // Draw image centered on pinch point
        this.ctx.drawImage(
            imageElement,
            x - drawWidth / 2,
            y - drawHeight / 2,
            drawWidth,
            drawHeight
        );

        // Restore opacity
        this.ctx.globalAlpha = 1.0;

        // Draw border
        this.ctx.strokeStyle = style.borderColor;
        this.ctx.lineWidth = style.borderWidth;
        this.ctx.strokeRect(
            x - drawWidth / 2,
            y - drawHeight / 2,
            drawWidth,
            drawHeight
        );

        // Restore context
        this.ctx.restore();
    }

    /**
     * Draw status text on canvas.
     */
    drawStatus(text, position = "top-left") {
        this.ctx.save();

        const padding = 10;
        let x, y;

        switch (position) {
            case "top-right":
                this.ctx.textAlign = "right";
                x = this.canvas.width - padding;
                y = padding + 20;
                break;
            case "bottom-left":
                this.ctx.textAlign = "left";
                x = padding;
                y = this.canvas.height - padding;
                break;
            case "bottom-right":
                this.ctx.textAlign = "right";
                x = this.canvas.width - padding;
                y = this.canvas.height - padding;
                break;
            default: // top-left
                this.ctx.textAlign = "left";
                x = padding;
                y = padding + 20;
        }

        // Draw text with shadow
        this.ctx.font = "16px Arial, sans-serif";
        this.ctx.shadowColor = "black";
        this.ctx.shadowBlur = 4;
        this.ctx.fillStyle = "#FFFFFF";
        this.ctx.fillText(text, x, y);

        this.ctx.restore();
    }

    /**
     * Draw a drop zone indicator.
     */
    drawDropZone(isActive = false) {
        const padding = 40;
        const x = padding;
        const y = padding;
        const width = this.canvas.width - padding * 2;
        const height = this.canvas.height - padding * 2;

        this.ctx.save();

        // Dashed border
        this.ctx.setLineDash([10, 10]);
        this.ctx.strokeStyle = isActive ? "#FFD700" : "#666666";
        this.ctx.lineWidth = 3;
        this.ctx.strokeRect(x, y, width, height);

        // Fill when active
        if (isActive) {
            this.ctx.fillStyle = "rgba(255, 215, 0, 0.1)";
            this.ctx.fillRect(x, y, width, height);
        }

        // Text
        this.ctx.setLineDash([]);
        this.ctx.textAlign = "center";
        this.ctx.textBaseline = "middle";
        this.ctx.font = "24px Arial, sans-serif";
        this.ctx.fillStyle = isActive ? "#FFD700" : "#999999";
        this.ctx.fillText(
            isActive ? "Release to receive" : "Pinch to receive image",
            this.canvas.width / 2,
            this.canvas.height / 2
        );

        this.ctx.restore();
    }

    /**
     * Resize canvas to match container.
     */
    resize(width, height) {
        this.canvas.width = width;
        this.canvas.height = height;
    }
}

// Export for use in other modules
window.UIRenderer = UIRenderer;
window.HAND_CONNECTIONS = HAND_CONNECTIONS;
