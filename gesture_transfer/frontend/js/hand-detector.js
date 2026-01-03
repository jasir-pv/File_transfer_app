/**
 * MediaPipe Hand Landmarker wrapper.
 * Handles initialization and frame processing for hand detection.
 */

// Import MediaPipe from CDN (loaded via script tag in HTML)
// We'll use the global FilesetResolver and HandLandmarker

class HandDetector {
    constructor() {
        this.handLandmarker = null;
        this.isRunning = false;
        this.isInitialized = false;
        this.onResultsCallback = null;
        this.lastVideoTime = -1;
    }

    /**
     * Initialize the MediaPipe HandLandmarker.
     * @param {Object} options - Configuration options
     * @param {string} options.modelPath - Path to the hand_landmarker.task model
     * @param {string} options.wasmPath - Path to MediaPipe WASM files
     * @param {number} options.numHands - Maximum number of hands to detect
     */
    async initialize(options = {}) {
        const {
            modelPath = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
            wasmPath = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm",
            numHands = 1
        } = options;

        try {
            // Wait for MediaPipe to be available
            if (typeof FilesetResolver === "undefined") {
                throw new Error("MediaPipe not loaded. Include the script tag in HTML.");
            }

            // Initialize the vision tasks
            const vision = await FilesetResolver.forVisionTasks(wasmPath);

            // Create the hand landmarker
            this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
                baseOptions: {
                    modelAssetPath: modelPath,
                    delegate: "GPU"  // Use GPU acceleration
                },
                runningMode: "VIDEO",
                numHands: numHands,
                minHandDetectionConfidence: 0.5,
                minHandPresenceConfidence: 0.5,
                minTrackingConfidence: 0.5
            });

            this.isInitialized = true;
            console.log("HandDetector initialized successfully");
            return true;

        } catch (error) {
            console.error("Failed to initialize HandDetector:", error);
            throw error;
        }
    }

    /**
     * Process a video frame and detect hands.
     * @param {HTMLVideoElement} videoElement - The video element to process
     * @param {number} timestamp - Current timestamp in milliseconds
     * @returns {Object|null} Detection results or null if not ready
     */
    processFrame(videoElement, timestamp) {
        if (!this.handLandmarker || !this.isRunning) {
            return null;
        }

        // Avoid processing the same frame twice
        if (videoElement.currentTime === this.lastVideoTime) {
            return null;
        }
        this.lastVideoTime = videoElement.currentTime;

        try {
            const results = this.handLandmarker.detectForVideo(videoElement, timestamp);

            if (this.onResultsCallback) {
                this.onResultsCallback(results);
            }

            return results;

        } catch (error) {
            console.error("Error processing frame:", error);
            return null;
        }
    }

    /**
     * Start processing frames.
     * @param {Function} callback - Callback function for results
     */
    start(callback = null) {
        if (!this.isInitialized) {
            console.warn("HandDetector not initialized. Call initialize() first.");
            return false;
        }

        this.onResultsCallback = callback;
        this.isRunning = true;
        this.lastVideoTime = -1;
        return true;
    }

    /**
     * Stop processing frames.
     */
    stop() {
        this.isRunning = false;
    }

    /**
     * Check if the detector is ready.
     * @returns {boolean}
     */
    isReady() {
        return this.isInitialized && this.handLandmarker !== null;
    }

    /**
     * Clean up resources.
     */
    dispose() {
        this.stop();
        if (this.handLandmarker) {
            this.handLandmarker.close();
            this.handLandmarker = null;
        }
        this.isInitialized = false;
    }
}

// Export for use in other modules
window.HandDetector = HandDetector;
