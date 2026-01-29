/**
 * ACK Agent
 * Handles acknowledgment of alerts with optimistic updates and retry
 */

const ACKAgent = {
    pendingAcks: [], // Queue for failed acks to retry

    /**
     * Initialize ACK agent
     */
    init() {
        // Retry pending acks when connection is restored
        store.subscribe((state) => {
            if (state.connection.status === 'connected' && this.pendingAcks.length > 0) {
                this._retryPendingAcks();
            }
        });

        console.log('[ACK] Agent initialized');
    },

    /**
     * Acknowledge an alert
     * @param {string} eventId - Alert event ID
     * @param {string} by - Who acknowledged (default: 'caregiver')
     * @returns {Promise<boolean>} Success status
     */
    async acknowledge(eventId, by = 'caregiver') {
        const state = store.getState();
        const alert = state.alerts.byId[eventId];

        if (!alert) {
            console.warn('[ACK] Alert not found:', eventId);
            return false;
        }

        if (alert.ack?.status === 'acked') {
            console.log('[ACK] Already acknowledged:', eventId);
            return true;
        }

        // Optimistic update
        const ackData = {
            status: 'acked',
            by: by,
            at: Date.now() / 1000
        };

        this._updateAlertAck(eventId, ackData);

        // Send to server
        const message = {
            type: 'ack',
            event_id: eventId,
            by: by
        };

        const sent = WSConnectionAgent.send(message);

        if (!sent) {
            // Queue for retry
            console.log('[ACK] Queued for retry:', eventId);
            this.pendingAcks.push({ eventId, by, ackData });
        } else {
            console.log('[ACK] Sent:', eventId);
        }

        // Show toast
        if (this.onAckSuccess) {
            this.onAckSuccess(alert);
        }

        return true;
    },

    /**
     * Update alert ack status in store
     */
    _updateAlertAck(eventId, ackData) {
        const state = store.getState();

        // Update byId
        store.update(`alerts.byId.${eventId}.ack`, ackData);

        // Update list
        const newList = state.alerts.list.map(alert =>
            alert.event_id === eventId
                ? { ...alert, ack: ackData }
                : alert
        );
        store.update('alerts.list', newList);

        // Recalculate bed risk
        const alert = state.alerts.byId[eventId];
        if (alert?.bed_id) {
            AlertInboxAgent._recalculateBedRisk(alert.bed_id);
        }
    },

    /**
     * Retry pending acknowledgments
     */
    _retryPendingAcks() {
        console.log('[ACK] Retrying', this.pendingAcks.length, 'pending acks');

        const toRetry = [...this.pendingAcks];
        this.pendingAcks = [];

        toRetry.forEach(({ eventId, by }) => {
            const message = {
                type: 'ack',
                event_id: eventId,
                by: by
            };

            const sent = WSConnectionAgent.send(message);

            if (!sent) {
                // Re-queue if still failed
                this.pendingAcks.push({ eventId, by });
            } else {
                console.log('[ACK] Retry successful:', eventId);
            }
        });
    },

    /**
     * Revert an optimistic ack (if server rejects)
     */
    revertAck(eventId) {
        const ackData = {
            status: 'new',
            by: null,
            at: null
        };

        this._updateAlertAck(eventId, ackData);
        console.log('[ACK] Reverted:', eventId);

        if (this.onAckFailed) {
            this.onAckFailed(eventId);
        }
    },

    /**
     * Get pending ack count
     */
    getPendingCount() {
        return this.pendingAcks.length;
    },

    // Callbacks (set by UI)
    onAckSuccess: null,
    onAckFailed: null
};

// Make globally available
window.ACKAgent = ACKAgent;
