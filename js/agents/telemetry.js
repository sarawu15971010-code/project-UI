/**
 * Telemetry Ingest Agent
 * Parses telemetry messages and updates bed state
 */

const TelemetryAgent = {
    OFFLINE_THRESHOLD_SEC: 120,
    LOW_CONFIDENCE_THRESHOLD: 40,

    /**
     * Initialize telemetry agent - register message handler
     */
    init() {
        WSConnectionAgent.onMessage('telemetry', (message) => {
            this.processTelemetry(message);
        });

        // Also handle snapshot messages if server sends them
        WSConnectionAgent.onMessage('snapshot', (message) => {
            if (message.beds) {
                message.beds.forEach(bed => this.processTelemetry({
                    type: 'telemetry',
                    ...bed
                }));
            }
        });

        console.log('[Telemetry] Agent initialized');
    },

    /**
     * Process incoming telemetry message
     * @param {object} data - Telemetry message from server
     */
    processTelemetry(data) {
        const {
            device_id,
            bed_id,
            ts,
            presence,
            motion,
            rr,
            hr,
            temp_est,
            signal_q,
            config_hint
        } = data;

        if (!bed_id) {
            console.warn('[Telemetry] Missing bed_id in telemetry');
            return;
        }

        const state = store.getState();
        const existingBed = state.beds.byId[bed_id];
        const now = Date.now() / 1000; // Current time in seconds

        // Calculate derived values
        const online = (now - ts) < this.OFFLINE_THRESHOLD_SEC;
        const confidenceTag = signal_q < this.LOW_CONFIDENCE_THRESHOLD ? 'low_confidence' : 'ok';

        // Compute risk level
        const risk = this._computeRisk(bed_id, online, state);

        // Build bed model
        const bedModel = {
            bed_id,
            device_id,
            label: existingBed?.label || `เตียง ${bed_id.replace('BED-', '')}`,
            patientName: existingBed?.patientName || config_hint?.patient_name || `ผู้ป่วย ${bed_id}`,
            online,
            last_seen_ts: ts,
            latestTelemetry: {
                presence,
                motion,
                rr,
                hr,
                temp_est,
                signal_q,
                ts
            },
            risk,
            confidenceTag,
            config_hint: config_hint || existingBed?.config_hint
        };

        // Update store
        store.update(`beds.byId.${bed_id}`, bedModel);

        // Add to order if new bed
        if (!existingBed) {
            const currentOrder = state.beds.order;
            if (!currentOrder.includes(bed_id)) {
                store.update('beds.order', [...currentOrder, bed_id]);
            }
        }
    },

    /**
     * Compute risk level for a bed
     * Priority: offline > critical alert > warning alert > normal
     */
    _computeRisk(bedId, online, state) {
        // Offline overrides everything
        if (!online) {
            return 'offline';
        }

        // Check for active alerts
        const alertIds = state.alerts.byBed[bedId] || [];
        let hasCritical = false;
        let hasWarning = false;

        alertIds.forEach(alertId => {
            const alert = state.alerts.byId[alertId];
            if (alert && alert.ack?.status === 'new') {
                if (alert.severity === 'critical') {
                    hasCritical = true;
                } else if (alert.severity === 'warning') {
                    hasWarning = true;
                }
            }
        });

        if (hasCritical) return 'critical';
        if (hasWarning) return 'warning';
        return 'normal';
    },

    /**
     * Mark a bed as offline (called by heartbeat check)
     */
    markOffline(bedId) {
        const state = store.getState();
        const bed = state.beds.byId[bedId];

        if (bed && bed.online) {
            store.update(`beds.byId.${bedId}.online`, false);
            store.update(`beds.byId.${bedId}.risk`, 'offline');
        }
    },

    /**
     * Get formatted value for display
     * Returns "--" if offline or value is null
     */
    formatValue(value, offline = false) {
        if (offline || value === null || value === undefined) {
            return '--';
        }
        return value;
    },

    /**
     * Calculate time ago string
     */
    getTimeAgo(timestamp) {
        if (!timestamp) return '';

        const now = Date.now() / 1000;
        const diff = Math.floor(now - timestamp);

        if (diff < 60) {
            return `${diff} วินาทีที่แล้ว`;
        } else if (diff < 3600) {
            const mins = Math.floor(diff / 60);
            return `${mins} นาทีที่แล้ว`;
        } else if (diff < 86400) {
            const hours = Math.floor(diff / 3600);
            return `${hours} ชั่วโมงที่แล้ว`;
        } else {
            const days = Math.floor(diff / 86400);
            return `${days} วันที่แล้ว`;
        }
    }
};

// Make globally available
window.TelemetryAgent = TelemetryAgent;
