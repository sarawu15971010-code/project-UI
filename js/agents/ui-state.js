/**
 * UI State Composition Agent
 * Provides UI-ready view models with formatting
 */

const UIStateAgent = {
    /**
     * Build BedCard view model
     */
    buildBedCardModel(bed) {
        if (!bed) return null;

        const telemetry = bed.latestTelemetry || {};
        const offline = !bed.online;
        const alertCount = AlertInboxAgent.getActiveAlertCount(bed.bed_id);

        return {
            bed_id: bed.bed_id,
            label: bed.label,
            patientName: bed.patientName,
            online: bed.online,
            risk: bed.risk,
            confidenceTag: bed.confidenceTag,
            alertCount,

            // Formatted metrics
            metrics: {
                rr: {
                    label: 'RR',
                    value: offline ? '--' : this._formatNumber(telemetry.rr, 1),
                    unit: 'bpm',
                    raw: telemetry.rr
                },
                hr: {
                    label: 'HR',
                    value: offline ? '--' : this._formatNumber(telemetry.hr, 0),
                    unit: 'bpm',
                    raw: telemetry.hr
                },
                temp: {
                    label: 'Temp',
                    value: offline ? '--' : this._formatNumber(telemetry.temp_est, 1),
                    unit: '°C',
                    raw: telemetry.temp_est
                },
                motion: {
                    label: 'Motion',
                    value: offline ? '--' : this._formatNumber(telemetry.motion, 0),
                    unit: '',
                    raw: telemetry.motion
                }
            },

            // Last updated
            lastUpdated: TelemetryAgent.getTimeAgo(telemetry.ts),
            lastUpdatedTs: telemetry.ts,

            // Signal quality
            signalQuality: this._getSignalLevel(telemetry.signal_q),
            signalValue: telemetry.signal_q,

            // CSS classes
            cardClass: this._getBedCardClass(bed.risk, offline),
            statusLabel: this._getRiskLabel(bed.risk),
            statusClass: `status-badge--${bed.risk}`
        };
    },

    /**
     * Build PatientDetail view model
     */
    buildPatientDetailModel(bedId) {
        const state = store.getState();
        const bed = state.beds.byId[bedId];

        if (!bed) return null;

        const telemetry = bed.latestTelemetry || {};
        const offline = !bed.online;
        const alerts = AlertInboxAgent.getAlertsByBed(bedId);

        return {
            ...this.buildBedCardModel(bed),

            // Full metrics for detail view
            fullMetrics: {
                rr: {
                    label: 'อัตราหายใจ',
                    value: offline ? '--' : this._formatNumber(telemetry.rr, 1),
                    unit: 'ครั้ง/นาที',
                    icon: 'lungs'
                },
                hr: {
                    label: 'อัตราชีพจร',
                    value: offline ? '--' : this._formatNumber(telemetry.hr, 0),
                    unit: 'ครั้ง/นาที',
                    icon: 'heart'
                },
                temp: {
                    label: 'อุณหภูมิ',
                    value: offline ? '--' : this._formatNumber(telemetry.temp_est, 1),
                    unit: '°C',
                    icon: 'thermometer'
                },
                motion: {
                    label: 'การเคลื่อนไหว',
                    value: offline ? '--' : this._formatNumber(telemetry.motion, 0),
                    unit: '',
                    icon: 'activity'
                },
                presence: {
                    label: 'มีผู้อยู่',
                    value: offline ? '--' : (telemetry.presence ? 'ใช่' : 'ไม่'),
                    unit: '',
                    icon: 'user'
                }
            },

            // Alert timeline
            alerts: alerts.map(alert => this.buildAlertRowModel(alert)),
            activeAlertCount: alerts.filter(a => a.ack?.status === 'new').length,

            // Config
            config: ConfigAgent.getConfig(bedId),

            // Offline info
            offlineMessage: offline ? 'อุปกรณ์ไม่ส่งข้อมูล' : null,
            lastSeenFormatted: offline
                ? `ข้อมูลล่าสุดเมื่อ ${TelemetryAgent.getTimeAgo(telemetry.ts)}`
                : null
        };
    },

    /**
     * Build AlertRow view model
     */
    buildAlertRowModel(alert) {
        if (!alert) return null;

        const state = store.getState();
        const bed = state.beds.byId[alert.bed_id];

        return {
            event_id: alert.event_id,
            bed_id: alert.bed_id,
            bedLabel: bed?.label || alert.bed_id,
            patientName: bed?.patientName || '-',
            severity: alert.severity,
            code: alert.code,
            title: alert.title,
            description: AlertInboxAgent.getCodeDescription(alert.code),

            // Formatted time
            timeFormatted: AlertInboxAgent.formatAlertTime(alert.ts),
            timestamp: alert.ts,

            // Key value from detail
            keyValue: this._formatAlertKeyValue(alert),

            // Ack status
            isAcked: alert.ack?.status === 'acked',
            ackedBy: alert.ack?.by,
            ackedAt: alert.ack?.at,

            // CSS classes
            rowClass: this._getAlertRowClass(alert),
            severityLabel: AlertInboxAgent.getSeverityLabel(alert.severity),
            iconClass: `alert-row__icon--${alert.severity}`
        };
    },

    /**
     * Build AlertDetail view model
     */
    buildAlertDetailModel(eventId) {
        const state = store.getState();
        const alert = state.alerts.byId[eventId];

        if (!alert) return null;

        const bed = state.beds.byId[alert.bed_id];
        const detail = alert.detail || {};

        return {
            ...this.buildAlertRowModel(alert),

            // Detailed info
            triggerCode: alert.code,
            triggerDescription: AlertInboxAgent.getCodeDescription(alert.code),

            // Threshold info
            thresholdInfo: this._getThresholdInfo(alert),

            // Snapshot values
            snapshot: {
                rr: { label: 'RR', value: this._formatNumber(detail.rr, 1), unit: 'bpm' },
                hr: { label: 'HR', value: this._formatNumber(detail.hr, 0), unit: 'bpm' },
                temp: { label: 'Temp', value: this._formatNumber(detail.temp_est, 1), unit: '°C' },
                motion: { label: 'Motion', value: this._formatNumber(detail.motion, 0), unit: '' },
                signal_q: { label: 'Signal', value: this._formatNumber(detail.signal_q, 0), unit: '%' }
            },

            // Actions
            canAck: alert.ack?.status === 'new',

            // Bed info
            bedInfo: bed ? {
                label: bed.label,
                patientName: bed.patientName,
                online: bed.online
            } : null
        };
    },

    // ============ Helper Methods ============

    _formatNumber(value, decimals = 0) {
        if (value === null || value === undefined) return '--';
        return Number(value).toFixed(decimals);
    },

    _getSignalLevel(signalQ) {
        if (signalQ === null || signalQ === undefined) return 'unknown';
        if (signalQ >= 80) return 'excellent';
        if (signalQ >= 60) return 'good';
        if (signalQ >= 40) return 'fair';
        return 'poor';
    },

    _getBedCardClass(risk, offline) {
        const classes = ['bed-card'];
        if (offline) classes.push('bed-card--offline');
        else if (risk === 'critical') classes.push('bed-card--critical');
        else if (risk === 'warning') classes.push('bed-card--warning');
        return classes.join(' ');
    },

    _getRiskLabel(risk) {
        const labels = {
            normal: 'ปกติ',
            warning: 'เตือน',
            critical: 'วิกฤต',
            offline: 'ออฟไลน์'
        };
        return labels[risk] || risk;
    },

    _getAlertRowClass(alert) {
        const classes = ['alert-row'];
        classes.push(`alert-row--${alert.severity}`);
        if (alert.ack?.status === 'acked') classes.push('alert-row--acked');
        return classes.join(' ');
    },

    _formatAlertKeyValue(alert) {
        const detail = alert.detail || {};

        switch (alert.code) {
            case 'RR_LOW':
                return `RR: ${this._formatNumber(detail.rr, 1)}`;
            case 'TEMP_HIGH':
                return `Temp: ${this._formatNumber(detail.temp_est, 1)}°C`;
            case 'IMMOBILE_45M':
                return `${detail.minutes || 45} นาที`;
            default:
                return '';
        }
    },

    _getThresholdInfo(alert) {
        const detail = alert.detail || {};

        switch (alert.code) {
            case 'RR_LOW':
                return `RR < ${detail.threshold || 8} นานเกิน ${detail.window_sec || 60} วินาที`;
            case 'TEMP_HIGH':
                return `อุณหภูมิ > ${detail.threshold || 38}°C`;
            case 'IMMOBILE_45M':
                return `ไม่เคลื่อนไหวเกิน ${detail.minutes || 45} นาที`;
            default:
                return '';
        }
    }
};

// Make globally available
window.UIStateAgent = UIStateAgent;
