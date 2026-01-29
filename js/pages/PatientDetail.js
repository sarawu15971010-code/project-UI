/**
 * Page: Patient Detail
 * Shows detailed metrics and alert timeline for a single patient/bed
 */

const PatientDetailPage = {
    bedId: null,

    /**
     * Set the bed ID to display
     */
    setBedId(bedId) {
        this.bedId = bedId;
    },

    /**
     * Render the patient detail page
     */
    render() {
        if (!this.bedId) {
            return Components.EmptyState(Icons.user, 'ไม่พบข้อมูล', 'กรุณาเลือกเตียงจากแดชบอร์ด');
        }

        const model = UIStateAgent.buildPatientDetailModel(this.bedId);

        if (!model) {
            return Components.EmptyState(Icons.user, 'ไม่พบข้อมูล', 'ไม่พบข้อมูลเตียงนี้');
        }

        return `
      <div class="page page--patient-detail">
        <button class="page__back" onclick="App.navigateTo('dashboard')">
          ${Icons.arrowLeft} กลับไปแดชบอร์ด
        </button>

        ${this._renderOfflineBanner(model)}

        <div class="patient-detail__header">
          <div class="patient-detail__info">
            <h1 class="patient-detail__name">${model.patientName}</h1>
            <div class="patient-detail__meta">
              <span>${model.label}</span>
              <span>•</span>
              ${Components.SignalQuality(model.signalQuality, model.signalValue)}
            </div>
          </div>
          ${Components.StatusBadge(model.risk, 'lg')}
        </div>

        <div class="patient-detail__metrics">
          ${this._renderFullMetrics(model)}
        </div>

        <div class="patient-detail__section">
          <h2 class="patient-detail__section-title">
            ${Icons.bell} การแจ้งเตือนล่าสุด
            ${model.activeAlertCount > 0
                ? `<span class="app__nav-link__badge">${model.activeAlertCount}</span>`
                : ''}
          </h2>
          ${this._renderAlertTimeline(model)}
        </div>

        <div class="patient-detail__section">
          <h2 class="patient-detail__section-title">
            ${Icons.settings} การตั้งค่า
          </h2>
          <button class="btn btn--secondary" onclick="App.navigateTo('settings', '${this.bedId}')">
            ตั้งค่า Threshold
          </button>
        </div>
      </div>
    `;
    },

    /**
     * Render offline banner if applicable
     */
    _renderOfflineBanner(model) {
        if (model.online) return '';

        return `
      <div class="patient-detail__offline-banner">
        <span class="patient-detail__offline-icon">${Icons.wifiOff}</span>
        <div>
          <div class="patient-detail__offline-text">${model.offlineMessage}</div>
          <div class="patient-detail__offline-time">${model.lastSeenFormatted}</div>
        </div>
      </div>
    `;
    },

    /**
     * Render full metrics grid
     */
    _renderFullMetrics(model) {
        const metrics = model.fullMetrics;
        const offline = !model.online;
        const lowConf = model.confidenceTag === 'low_confidence';

        return Object.values(metrics).map(m =>
            Components.MetricChip(m, lowConf, offline, 'lg')
        ).join('');
    },

    /**
     * Render alert timeline
     */
    _renderAlertTimeline(model) {
        const alerts = model.alerts;

        if (alerts.length === 0) {
            return `
        <div class="empty-state" style="padding: var(--space-8);">
          <p class="text-muted">ยังไม่มีการแจ้งเตือน</p>
        </div>
      `;
        }

        return `
      <div class="alerts-inbox__list">
        ${alerts.slice(0, 10).map(alert => Components.AlertRow(alert)).join('')}
        ${alerts.length > 10
                ? `<button class="btn btn--secondary w-full mt-4" onclick="App.navigateTo('alerts')">
               ดูทั้งหมด (${alerts.length})
             </button>`
                : ''}
      </div>
    `;
    }
};

// Make globally available
window.PatientDetailPage = PatientDetailPage;
