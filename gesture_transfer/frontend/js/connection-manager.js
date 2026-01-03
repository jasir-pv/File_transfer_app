/**
 * Connection manager for handling device pairing.
 * Manages session creation, QR codes, and manual IP entry.
 */

class ConnectionManager {
    constructor() {
        this.sessionId = null;
        this.serverUrl = null;
        this.isConnected = false;
        this.peerConnected = false;

        // Callbacks
        this.onSessionCreated = null;
        this.onConnectionReady = null;
        this.onConnectionLost = null;
        this.onError = null;
    }

    /**
     * Get server info including local IP.
     */
    async getServerInfo() {
        try {
            const response = await fetch("/api/server-info");
            if (!response.ok) {
                throw new Error("Failed to get server info");
            }
            return await response.json();

        } catch (error) {
            console.error("Error getting server info:", error);
            throw error;
        }
    }

    /**
     * Create a new pairing session.
     */
    async createSession() {
        try {
            const response = await fetch("/api/session", {
                method: "POST"
            });

            if (!response.ok) {
                throw new Error("Failed to create session");
            }

            const data = await response.json();
            this.sessionId = data.session_id;
            this.serverUrl = data.server_url;

            console.log("Session created:", this.sessionId);

            if (this.onSessionCreated) {
                this.onSessionCreated(data);
            }

            return data;

        } catch (error) {
            console.error("Error creating session:", error);
            if (this.onError) {
                this.onError(error);
            }
            throw error;
        }
    }

    /**
     * Get QR code URL for a session.
     */
    getQRCodeUrl(sessionId = null) {
        const sid = sessionId || this.sessionId;
        if (!sid) return null;
        return `/api/qr/${sid}`;
    }

    /**
     * Parse connection parameters from URL.
     */
    static parseUrlParams() {
        const params = new URLSearchParams(window.location.search);
        return {
            sessionId: params.get("session"),
            host: window.location.host
        };
    }

    /**
     * Update connection status from WebSocket message.
     */
    updateStatus(status) {
        this.isConnected = true;
        this.peerConnected = status.ready;

        if (status.ready && this.onConnectionReady) {
            this.onConnectionReady(status);
        }
    }

    /**
     * Handle disconnection.
     */
    handleDisconnect() {
        this.isConnected = false;
        this.peerConnected = false;

        if (this.onConnectionLost) {
            this.onConnectionLost();
        }
    }

    /**
     * Validate session ID format.
     */
    static isValidSessionId(sessionId) {
        if (!sessionId) return false;
        return /^[A-Za-z0-9_-]{16,32}$/.test(sessionId);
    }

    /**
     * Build connection URL for manual entry.
     */
    buildConnectionUrl(host, sessionId, deviceType = "sender") {
        return `http://${host}/${deviceType}.html?session=${sessionId}`;
    }

    /**
     * Get connection state summary.
     */
    getState() {
        return {
            sessionId: this.sessionId,
            serverUrl: this.serverUrl,
            isConnected: this.isConnected,
            peerConnected: this.peerConnected,
            isReady: this.isConnected && this.peerConnected
        };
    }
}

// Export for use in other modules
window.ConnectionManager = ConnectionManager;
