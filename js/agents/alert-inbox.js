/**
 * Alert Inbox Agent
 * Manages alert list, deduplication, and bed severity updates
 */

const AlertInboxAgent = {
    /**
     * Initialize alert agent - register message handler
     */
    init() {
        WSConnectionAgent.onMessage('alert', (message) => {
            this.processAlert(message);
        });

        WSConnectionAgent.onMessage('alert_update', (message) => {
            this.updateAlert(message);
        });

        console.log('[AlertInbox] Agent initialized');
    },

    /**
     * Process incoming alert message
     * @param {object} data - Alert message from server
     */
    processAlert(data) {
        const {
            event_id,
            bed_id,
            ts,
            severity,
            code,
            title,
            detail,
            ack
        } = data;

        if (!event_id) {
            console.warn('[AlertInbox] Missing event_id in alert');
            return;
        }

        const state = store.getState();

        // Check for duplicate (dedupe by event_id)
        if (state.alerts.byId[event_id]) {
            console.log('[AlertInbox] Duplicate alert ignored:', event_id);
            return;
        }

        // Build alert model
        const alertModel = {
            event_id,
            bed_id,
            ts,
            severity,
            code,
            title,
            detail: detail || {},
            ack: ack || { status: 'new', by: null, at: null },
            receivedAt: Date.now()
        };

        // Add to byId
        store.update(`alerts.byId.${event_id}`, alertModel);

        // Add to list (prepend - newest first)
        const newList = [alertModel, ...state.alerts.list];
        store.update('alerts.list', newList);

        // Add to byBed
        const bedAlerts = state.alerts.byBed[bed_id] || [];
        if (!bedAlerts.includes(event_id)) {
            store.update(`alerts.byBed.${bed_id}`, [event_id, ...bedAlerts]);
        }

        // Update bed risk level
        this._updateBedRisk(bed_id, severity);

        // Trigger notification (if handler registered)
        if (this.onNewAlert) {
            this.onNewAlert(alertModel);
        }

        console.log('[AlertInbox] New alert:', event_id, severity, code);
    },

    /**
     * Update existing alert (e.g., from server sync)
     */
    updateAlert(data) {
        const { event_id, ack } = data;

        if (!event_id) return;

        const state = store.getState();
        const existingAlert = state.alerts.byId[event_id];

        if (!existingAlert) {
            console.warn('[AlertInbox] Alert not found for update:', event_id);
            return;
        }

        // Update ack status
        if (ack) {
            store.update(`alerts.byId.${event_id}.ack`, ack);

            // Update in list as well
            const newList = state.alerts.list.map(alert =>
                alert.event_id === event_id
                    ? { ...alert, ack }
                    : alert
            );
            store.update('alerts.list', newList);

            // Recalculate bed risk
            this._recalculateBedRisk(existingAlert.bed_id);
        }
    },

    /**
     * Update bed risk level based on new alert
     */
    _updateBedRisk(bedId, severity) {
        const state = store.getState();
        const bed = state.beds.byId[bedId];

        if (!bed) return;

        // Don't override offline
        if (!bed.online) return;

        // Escalate risk if needed
        if (severity === 'critical') {
            store.update(`beds.byId.${bedId}.risk`, 'critical');
        } else if (severity === 'warning' && bed.risk !== 'critical') {
            store.update(`beds.byId.${bedId}.risk`, 'warning');
        }
    },

    /**
     * Recalculate bed risk after alert acknowledgment
     */
    _recalculateBedRisk(bedId) {
        const state = store.getState();
        const bed = state.beds.byId[bedId];

        if (!bed) return;
        if (!bed.online) return;

        // Check for any active alerts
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

        let newRisk = 'normal';
        if (hasCritical) newRisk = 'critical';
        else if (hasWarning) newRisk = 'warning';

        store.update(`beds.byId.${bedId}.risk`, newRisk);
    },

    /**
     * Get active alert count for a bed
     */
    getActiveAlertCount(bedId) {
        const state = store.getState();
        const alertIds = state.alerts.byBed[bedId] || [];

        return alertIds.filter(id => {
            const alert = state.alerts.byId[id];
            return alert && alert.ack?.status === 'new';
        }).length;
    },

    /**
     * Get all alerts for a bed (sorted by time)
     */
    getAlertsByBed(bedId) {
        const state = store.getState();
        const alertIds = state.alerts.byBed[bedId] || [];

        return alertIds
            .map(id => state.alerts.byId[id])
            .filter(Boolean)
            .sort((a, b) => b.ts - a.ts);
    },

    /**
     * Format alert timestamp
     */
    formatAlertTime(ts) {
        const date = new Date(ts * 1000);
        const now = new Date();
        const isToday = date.toDateString() === now.toDateString();

        const time = date.toLocaleTimeString('th-TH', {
            hour: '2-digit',
            minute: '2-digit'
        });

        if (isToday) {
            return time;
        }

        const dateStr = date.toLocaleDateString('th-TH', {
            day: 'numeric',
            month: 'short'
        });

        return `${dateStr} ${time}`;
    },

    /**
     * Get severity label in Thai
     */
    getSeverityLabel(severity) {
        const labels = {
            critical: 'วิกฤต',
            warning: 'เตือน'
        };
        return labels[severity] || severity;
    },

    /**
     * Get code description in Thai
     */
    getCodeDescription(code) {
        const descriptions = {
            'IMMOBILE_45M': 'ไม่เคลื่อนไหวเกิน 45 นาที',
            'RR_LOW': 'อัตราการหายใจต่ำกว่าปกติ',
            'TEMP_HIGH': 'อุณหภูมิสูง (คัดกรอง)',
            'ARRHYTHMIA_SUSPECT': 'ชีพจรผิดปกติ (เฝ้าระวัง)',
            'DEVICE_OFFLINE': 'อุปกรณ์ไม่ส่งข้อมูล'
        };
        return descriptions[code] || code;
    },

    // Callback for new alert (set by UI)
    onNewAlert: null
};

// Make globally available
window.AlertInboxAgent = AlertInboxAgent;
