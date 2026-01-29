/**
 * Page: Alert Detail
 * Shows detailed information about a single alert
 */

const AlertDetailPage = {
    eventId: null,

    /**
     * Set the event ID to display
     */
    setEventId(eventId) {
        this.eventId = eventId;
    },

    /**
     * Render the alert detail page
     */
    render() {
        if (!this.eventId) {
            return Components.EmptyState(Icons.alertCircle, 'ไม่พบข้อมูล', 'กรุณาเลือกการแจ้งเตือนจากรายการ');
        }

        const model = UIStateAgent.buildAlertDetailModel(this.eventId);

        if (!model) {
            return Components.EmptyState(Icons.alertCircle, 'ไม่พบข้อมูล', 'ไม่พบการแจ้งเตือนนี้');
        }

        const iconClass = model.severity === 'critical' ? 'alert-detail__icon--critical' : 'alert-detail__icon--warning';
        const icon = model.severity === 'critical' ? Icons.alertCircle : Icons.alertTriangle;

        return `
      <div class="page page--alert-detail">
        <button class="page__back" onclick="App.navigateTo('alerts')">
          ${Icons.arrowLeft} กลับไปรายการแจ้งเตือน
        </button>

        <div class="alert-detail__header">
          <div class="alert-detail__icon ${iconClass}">
            ${icon}
          </div>
          <div class="alert-detail__info">
            <h1 class="alert-detail__title">${model.title}</h1>
            <div class="alert-detail__meta">
              ${Components.StatusBadge(model.severity)}
              <span>•</span>
              <span>${model.bedLabel}</span>
              <span>•</span>
              <span>${model.timeFormatted}</span>
            </div>
          </div>
        </div>

        <div class="alert-detail__section">
          <h3 class="alert-detail__section-title">สาเหตุการแจ้งเตือน</h3>
          <div class="alert-detail__trigger">
            <div class="alert-detail__trigger-code">${model.triggerCode}</div>
            <div class="alert-detail__trigger-desc">${model.thresholdInfo}</div>
          </div>
        </div>

        <div class="alert-detail__section">
          <h3 class="alert-detail__section-title">ค่าที่บันทึก ณ เวลาแจ้งเตือน</h3>
          <div class="alert-detail__snapshot">
            ${this._renderSnapshot(model.snapshot)}
          </div>
        </div>

        ${this._renderAckStatus(model)}

        <div class="alert-detail__actions">
          ${this._renderActions(model)}
        </div>
      </div>
    `;
    },

    /**
     * Render snapshot values
     */
    _renderSnapshot(snapshot) {
        return Object.values(snapshot).map(item => `
      <div class="alert-detail__snapshot-item">
        <div class="alert-detail__snapshot-label">${item.label}</div>
        <div class="alert-detail__snapshot-value">${item.value}${item.unit ? ` ${item.unit}` : ''}</div>
      </div>
    `).join('');
    },

    /**
     * Render ack status section
     */
    _renderAckStatus(model) {
        if (!model.isAcked) return '';

        const ackedTime = model.ackedAt
            ? new Date(model.ackedAt * 1000).toLocaleString('th-TH')
            : 'ไม่ทราบ';

        return `
      <div class="alert-detail__section">
        <h3 class="alert-detail__section-title">สถานะ</h3>
        <div class="settings__saved-message">
          ${Icons.checkCircle}
          รับทราบแล้วโดย ${model.ackedBy || 'ผู้ดูแล'} เมื่อ ${ackedTime}
        </div>
      </div>
    `;
    },

    /**
     * Render action buttons
     */
    _renderActions(model) {
        if (model.isAcked) {
            return `
        <button class="btn btn--secondary" onclick="App.navigateTo('patient', '${model.bed_id}')">
          ดูข้อมูลผู้ป่วย
        </button>
      `;
        }

        return `
      <button class="btn btn--primary btn--lg" onclick="AlertDetailPage.acknowledge()">
        ${Icons.check} รับทราบ (ACK)
      </button>
      <button class="btn btn--secondary" onclick="App.navigateTo('patient', '${model.bed_id}')">
        ดูข้อมูลผู้ป่วย
      </button>
    `;
    },

    /**
     * Acknowledge the alert
     */
    async acknowledge() {
        if (!this.eventId) return;

        const success = await ACKAgent.acknowledge(this.eventId);

        if (success) {
            Toast.success('รับทราบการแจ้งเตือนแล้ว');
            App.render();
        }
    }
};

// Make globally available
window.AlertDetailPage = AlertDetailPage;
