/**
 * WebSocket Connection Agent
 * Handles connection lifecycle, reconnection, and message routing
 */

const WSConnectionAgent = {
    ws: null,
    url: null,
    reconnectAttempts: 0,
    maxReconnectAttempts: 10,
    reconnectTimer: null,
    heartbeatTimer: null,
    messageHandlers: new Map(),

    /**
     * Initialize and connect to WebSocket server
     * @param {string} url - WebSocket URL (e.g., ws://localhost:8080)
     */
    connect(url) {
        this.url = url;
        this.reconnectAttempts = 0;
        this._createConnection();
    },

    /**
     * Create WebSocket connection
     */
    _createConnection() {
        // Update store status
        store.update('connection.status', 'connecting');
        store.update('connection.error', null);

        try {
            this.ws = new WebSocket(this.url);
            this._setupEventHandlers();
        } catch (error) {
            console.error('[WS] Connection error:', error);
            store.update('connection.status', 'disconnected');
            store.update('connection.error', error.message);
            this._scheduleReconnect();
        }
    },

    /**
     * Setup WebSocket event handlers
     */
    _setupEventHandlers() {
        this.ws.onopen = () => {
            console.log('[WS] Connected');
            this.reconnectAttempts = 0;
            store.update('connection.status', 'connected');
            store.update('connection.lastConnectedAt', Date.now());
            store.update('connection.error', null);
            this._startHeartbeat();
        };

        this.ws.onclose = (event) => {
            console.log('[WS] Disconnected', event.code, event.reason);
            this._stopHeartbeat();

            if (this.reconnectAttempts === 0) {
                store.update('connection.status', 'disconnected');
            }

            this._scheduleReconnect();
        };

        this.ws.onerror = (error) => {
            console.error('[WS] Error:', error);
            store.update('connection.error', 'Connection error');
        };

        this.ws.onmessage = (event) => {
            store.update('connection.lastMessageAt', Date.now());
            this._handleMessage(event.data);
        };
    },

    /**
     * Handle incoming message and route to handlers
     */
    _handleMessage(data) {
        try {
            const message = JSON.parse(data);
            const { type } = message;

            // Route to registered handlers
            const handlers = this.messageHandlers.get(type) || [];
            handlers.forEach(handler => {
                try {
                    handler(message);
                } catch (error) {
                    console.error(`[WS] Handler error for ${type}:`, error);
                }
            });

            // Log unknown message types
            if (handlers.length === 0) {
                console.warn('[WS] No handler for message type:', type);
            }
        } catch (error) {
            console.error('[WS] Failed to parse message:', error);
        }
    },

    /**
     * Register a handler for a message type
     * @param {string} type - Message type (e.g., 'telemetry', 'alert')
     * @param {Function} handler - Handler function
     * @returns {Function} Unsubscribe function
     */
    onMessage(type, handler) {
        if (!this.messageHandlers.has(type)) {
            this.messageHandlers.set(type, []);
        }
        this.messageHandlers.get(type).push(handler);

        return () => {
            const handlers = this.messageHandlers.get(type);
            const index = handlers.indexOf(handler);
            if (index > -1) {
                handlers.splice(index, 1);
            }
        };
    },

    /**
     * Send a message to the server
     * @param {object} message - Message to send
     * @returns {boolean} Success status
     */
    send(message) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
            return true;
        }
        console.warn('[WS] Cannot send - not connected');
        return false;
    },

    /**
     * Schedule reconnection with exponential backoff
     */
    _scheduleReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.error('[WS] Max reconnection attempts reached');
            store.update('connection.status', 'disconnected');
            store.update('connection.error', 'ไม่สามารถเชื่อมต่อได้');
            return;
        }

        this.reconnectAttempts++;
        store.update('connection.status', 'reconnecting');

        // Exponential backoff with jitter: min 1s, max 30s
        const baseDelay = Math.min(1000 * Math.pow(2, this.reconnectAttempts - 1), 30000);
        const jitter = Math.random() * 1000;
        const delay = baseDelay + jitter;

        console.log(`[WS] Reconnecting in ${Math.round(delay / 1000)}s (attempt ${this.reconnectAttempts})`);

        this.reconnectTimer = setTimeout(() => {
            this._createConnection();
        }, delay);
    },

    /**
     * Start heartbeat check - mark beds offline if no messages
     */
    _startHeartbeat() {
        const OFFLINE_THRESHOLD = 120000; // 120 seconds

        this.heartbeatTimer = setInterval(() => {
            const state = store.getState();
            const lastMessage = state.connection.lastMessageAt;
            const now = Date.now();

            // Check if we haven't received messages for too long
            if (lastMessage && (now - lastMessage > OFFLINE_THRESHOLD)) {
                // Mark all beds as potentially offline
                const beds = state.beds.byId;
                Object.keys(beds).forEach(bedId => {
                    const bed = beds[bedId];
                    const lastSeen = bed.last_seen_ts * 1000; // Convert to ms
                    if (now - lastSeen > OFFLINE_THRESHOLD) {
                        store.update(`beds.byId.${bedId}.online`, false);
                        store.update(`beds.byId.${bedId}.risk`, 'offline');
                    }
                });
            }
        }, 10000); // Check every 10 seconds
    },

    /**
     * Stop heartbeat check
     */
    _stopHeartbeat() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
    },

    /**
     * Disconnect from server
     */
    disconnect() {
        this._stopHeartbeat();

        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }

        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }

        store.update('connection.status', 'disconnected');
    },

    /**
     * Check if currently connected
     */
    isConnected() {
        return this.ws && this.ws.readyState === WebSocket.OPEN;
    }
};

// Make globally available
window.WSConnectionAgent = WSConnectionAgent;
