/**
 * WebSocket client for device communication.
 * Handles connection, reconnection, and message routing.
 */

class WebSocketClient {
    constructor() {
        this.socket = null;
        this.serverUrl = null;
        this.sessionId = null;
        this.deviceType = null;

        // Reconnection settings
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 2000;
        this.reconnectTimer = null;

        // Connection state
        this.isConnected = false;
        this.isConnecting = false;

        // Callbacks
        this.onConnect = null;
        this.onDisconnect = null;
        this.onMessage = null;
        this.onError = null;
        this.onConnectionStatus = null;
        this.onImageReceived = null;
        this.onTransferComplete = null;
    }

    /**
     * Connect to the WebSocket server.
     * @param {string} serverUrl - Server URL (host:port)
     * @param {string} sessionId - Session ID for pairing
     * @param {string} deviceType - "sender" or "receiver"
     */
    connect(serverUrl, sessionId, deviceType) {
        if (this.isConnecting || this.isConnected) {
            console.log("Already connected or connecting");
            return;
        }

        this.serverUrl = serverUrl;
        this.sessionId = sessionId;
        this.deviceType = deviceType;
        this.isConnecting = true;

        // Build WebSocket URL
        const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
        const wsUrl = `${protocol}//${serverUrl}/ws/${sessionId}/${deviceType}`;

        console.log(`Connecting to ${wsUrl}...`);

        try {
            this.socket = new WebSocket(wsUrl);

            this.socket.onopen = () => {
                console.log("WebSocket connected");
                this.isConnected = true;
                this.isConnecting = false;
                this.reconnectAttempts = 0;

                if (this.onConnect) {
                    this.onConnect();
                }
            };

            this.socket.onclose = (event) => {
                console.log(`WebSocket closed: ${event.code} ${event.reason}`);
                this.isConnected = false;
                this.isConnecting = false;

                if (this.onDisconnect) {
                    this.onDisconnect(event);
                }

                // Attempt reconnection if not intentionally closed
                if (event.code !== 1000 && event.code !== 4001) {
                    this.attemptReconnect();
                }
            };

            this.socket.onerror = (error) => {
                console.error("WebSocket error:", error);
                this.isConnecting = false;

                if (this.onError) {
                    this.onError(error);
                }
            };

            this.socket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleMessage(data);
                } catch (error) {
                    console.error("Error parsing message:", error);
                }
            };

        } catch (error) {
            console.error("Failed to create WebSocket:", error);
            this.isConnecting = false;
            if (this.onError) {
                this.onError(error);
            }
        }
    }

    /**
     * Handle incoming WebSocket message.
     */
    handleMessage(data) {
        switch (data.type) {
            case "connection_status":
                if (this.onConnectionStatus) {
                    this.onConnectionStatus(data);
                }
                break;

            case "incoming_image":
                if (this.onImageReceived) {
                    this.onImageReceived(data);
                }
                break;

            case "transfer_complete":
                if (this.onTransferComplete) {
                    this.onTransferComplete(data);
                }
                break;

            case "transfer_failed":
                if (this.onError) {
                    this.onError(new Error(data.error || "Transfer failed"));
                }
                break;

            case "pong":
                // Keep-alive response
                break;

            default:
                console.log("Unknown message type:", data.type);
                if (this.onMessage) {
                    this.onMessage(data);
                }
        }
    }

    /**
     * Send a message to the server.
     */
    send(data) {
        if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
            console.warn("WebSocket not connected");
            return false;
        }

        try {
            this.socket.send(JSON.stringify(data));
            return true;
        } catch (error) {
            console.error("Failed to send message:", error);
            return false;
        }
    }

    /**
     * Send an image to the receiver.
     */
    sendImage(imageData, filename) {
        return this.send({
            type: "image_transfer",
            image_data: imageData,
            filename: filename,
            timestamp: Date.now()
        });
    }

    /**
     * Send a ping to keep connection alive.
     */
    ping() {
        return this.send({ type: "ping" });
    }

    /**
     * Attempt to reconnect after disconnection.
     */
    attemptReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.log("Max reconnect attempts reached");
            if (this.onError) {
                this.onError(new Error("Connection lost. Please refresh the page."));
            }
            return;
        }

        // Clear any existing timer
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
        }

        // Calculate delay with exponential backoff
        const delay = Math.min(
            this.reconnectDelay * Math.pow(2, this.reconnectAttempts),
            30000
        );

        this.reconnectAttempts++;
        console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

        this.reconnectTimer = setTimeout(() => {
            this.connect(this.serverUrl, this.sessionId, this.deviceType);
        }, delay);
    }

    /**
     * Disconnect from the server.
     */
    disconnect() {
        // Clear reconnect timer
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }

        // Close socket
        if (this.socket) {
            this.socket.close(1000, "Client disconnect");
            this.socket = null;
        }

        this.isConnected = false;
        this.isConnecting = false;
    }

    /**
     * Get connection state.
     */
    getState() {
        return {
            isConnected: this.isConnected,
            isConnecting: this.isConnecting,
            sessionId: this.sessionId,
            deviceType: this.deviceType,
            reconnectAttempts: this.reconnectAttempts
        };
    }
}

// Export for use in other modules
window.WebSocketClient = WebSocketClient;
