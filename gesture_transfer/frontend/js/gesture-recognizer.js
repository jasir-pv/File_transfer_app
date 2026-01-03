/**
 * Pinch gesture detection using hand landmarks.
 * Detects when thumb and index finger are close together (pinch).
 */

// Hand landmark indices from MediaPipe
const HandLandmark = {
    WRIST: 0,
    THUMB_CMC: 1,
    THUMB_MCP: 2,
    THUMB_IP: 3,
    THUMB_TIP: 4,
    INDEX_FINGER_MCP: 5,
    INDEX_FINGER_PIP: 6,
    INDEX_FINGER_DIP: 7,
    INDEX_FINGER_TIP: 8,
    MIDDLE_FINGER_MCP: 9,
    MIDDLE_FINGER_PIP: 10,
    MIDDLE_FINGER_DIP: 11,
    MIDDLE_FINGER_TIP: 12,
    RING_FINGER_MCP: 13,
    RING_FINGER_PIP: 14,
    RING_FINGER_DIP: 15,
    RING_FINGER_TIP: 16,
    PINKY_MCP: 17,
    PINKY_PIP: 18,
    PINKY_DIP: 19,
    PINKY_TIP: 20
};

class GestureRecognizer {
    constructor(options = {}) {
        // Detection thresholds (normalized coordinates 0-1)
        this.PINCH_THRESHOLD = options.pinchThreshold || 0.06;
        this.RELEASE_THRESHOLD = options.releaseThreshold || 0.10;

        // Minimum pinch duration to avoid accidental triggers (ms)
        this.MIN_PINCH_DURATION = options.minPinchDuration || 100;

        // State
        this.isPinching = false;
        this.wasPinching = false;
        this.pinchStartTime = null;
        this.lastPinchPoint = null;
        this.lastDistance = 1;

        // Smoothing (simple moving average)
        this.distanceHistory = [];
        this.historySize = 3;

        // Callbacks
        this.onPinchStart = null;
        this.onPinchEnd = null;
        this.onPinchHold = null;
        this.onHandLost = null;
    }

    /**
     * Calculate Euclidean distance between two landmarks.
     */
    calculateDistance(landmark1, landmark2) {
        const dx = landmark1.x - landmark2.x;
        const dy = landmark1.y - landmark2.y;
        const dz = (landmark1.z || 0) - (landmark2.z || 0);
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    /**
     * Get the midpoint between thumb and index finger tips.
     */
    getPinchPoint(landmarks) {
        const thumb = landmarks[HandLandmark.THUMB_TIP];
        const index = landmarks[HandLandmark.INDEX_FINGER_TIP];
        return {
            x: (thumb.x + index.x) / 2,
            y: (thumb.y + index.y) / 2,
            z: ((thumb.z || 0) + (index.z || 0)) / 2
        };
    }

    /**
     * Apply smoothing to distance values.
     */
    smoothDistance(distance) {
        this.distanceHistory.push(distance);
        if (this.distanceHistory.length > this.historySize) {
            this.distanceHistory.shift();
        }

        const sum = this.distanceHistory.reduce((a, b) => a + b, 0);
        return sum / this.distanceHistory.length;
    }

    /**
     * Detect pinch gesture from hand landmarks.
     * @param {Array} handLandmarks - Array of landmark arrays for detected hands
     * @returns {Object} Gesture state
     */
    detectPinch(handLandmarks) {
        // No hands detected
        if (!handLandmarks || handLandmarks.length === 0) {
            if (this.isPinching) {
                this.isPinching = false;
                this.distanceHistory = [];
                if (this.onHandLost) {
                    this.onHandLost();
                }
                if (this.onPinchEnd) {
                    this.onPinchEnd(this.lastPinchPoint, 0);
                }
            }
            return {
                isPinching: false,
                pinchPoint: null,
                distance: 1,
                landmarks: null,
                confidence: 0
            };
        }

        const landmarks = handLandmarks[0];  // Use first detected hand
        const thumbTip = landmarks[HandLandmark.THUMB_TIP];
        const indexTip = landmarks[HandLandmark.INDEX_FINGER_TIP];

        // Calculate raw distance
        const rawDistance = this.calculateDistance(thumbTip, indexTip);
        const distance = this.smoothDistance(rawDistance);

        // Get pinch point
        const pinchPoint = this.getPinchPoint(landmarks);
        this.lastPinchPoint = pinchPoint;
        this.lastDistance = distance;

        // Store previous state
        this.wasPinching = this.isPinching;

        // State machine with hysteresis
        if (!this.isPinching && distance < this.PINCH_THRESHOLD) {
            // Pinch started
            this.isPinching = true;
            this.pinchStartTime = Date.now();

            if (this.onPinchStart) {
                this.onPinchStart(pinchPoint, distance);
            }

        } else if (this.isPinching && distance > this.RELEASE_THRESHOLD) {
            // Pinch released
            const duration = Date.now() - this.pinchStartTime;

            // Only trigger if pinch was held long enough
            if (duration >= this.MIN_PINCH_DURATION) {
                if (this.onPinchEnd) {
                    this.onPinchEnd(pinchPoint, duration);
                }
            }

            this.isPinching = false;
            this.pinchStartTime = null;

        } else if (this.isPinching) {
            // Pinch held
            if (this.onPinchHold) {
                const duration = Date.now() - this.pinchStartTime;
                this.onPinchHold(pinchPoint, duration);
            }
        }

        return {
            isPinching: this.isPinching,
            pinchPoint: pinchPoint,
            distance: distance,
            landmarks: landmarks,
            confidence: 1 - Math.min(distance / this.RELEASE_THRESHOLD, 1)
        };
    }

    /**
     * Reset the gesture state.
     */
    reset() {
        this.isPinching = false;
        this.wasPinching = false;
        this.pinchStartTime = null;
        this.distanceHistory = [];
    }

    /**
     * Update thresholds dynamically.
     */
    setThresholds(pinch, release) {
        this.PINCH_THRESHOLD = pinch;
        this.RELEASE_THRESHOLD = release;
    }
}

// Export for use in other modules
window.GestureRecognizer = GestureRecognizer;
window.HandLandmark = HandLandmark;
