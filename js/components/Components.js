/**
 * UI Components
 * Reusable component render functions
 */

const Components = {
    /**
     * Status Badge Component
     * @param {string} severity - normal|warning|critical|offline
     * @param {string} size - '' | 'lg'
     */
    StatusBadge(severity, size = '') {
        const labels = {
            normal: 'ปกติ',
            warning: 'เตือน',
            critical: 'วิกฤต',
            offline: 'ออฟไลน์'
        };

        const sizeClass = size ? `status-badge--${size}` : '';

        return `
      <span class="status-badge status-badge--${severity} ${sizeClass}">
        <span class="status-badge__icon"></span>
        <span class="status-badge__label">${labels[severity] || severity}</span>
      </span>
    `;
    },

    /**
     * Metric Chip Component
     * @param {object} metric - { label, value, unit }
     * @param {boolean} lowConfidence - Show low confidence indicator
     * @param {boolean} offline - Is device offline
     * @param {string} size - '' | 'lg'
     */
    MetricChip(metric, lowConfidence = false, offline = false, size = '') {
        const classes = ['metric-chip'];
        if (offline) classes.push('metric-chip--offline');
        if (lowConfidence && !offline) classes.push('metric-chip--low-confidence');
        if (size) classes.push(`metric-chip--${size}`);

        return `
      <div class="${classes.join(' ')}">
        <span class="metric-chip__label">${metric.label}</span>
        <span class="metric-chip__value">${metric.value}</span>
        ${metric.unit ? `<span class="metric-chip__unit">${metric.unit}</span>` : ''}
      </div>
    `;
    },

    /**
     * Connection Banner Component
     */
    ConnectionBanner(status) {
        const content = {
            connecting: {
                icon: Icons.spinner,
                text: 'กำลังเชื่อมต่อ...'
            },
            reconnecting: {
                icon: Icons.spinner,
                text: 'กำลังเชื่อมต่อใหม่...'
            },
            disconnected: {
                icon: Icons.wifiOff,
                text: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์'
            },
            connected: {
                icon: Icons.check,
                text: 'เชื่อมต่อแล้ว'
            }
        };

        const data = content[status] || content.disconnected;

        // Hide banner when connected
        if (status === 'connected') {
            return '';
        }

        return `
      <div class="connection-banner connection-banner--${status}">
        <span class="connection-banner__icon">${data.icon}</span>
        <span class="connection-banner__text">${data.text}</span>
      </div>
    `;
    },

    /**
     * Connection Pill (for header)
     */
    ConnectionPill(status) {
        const labels = {
            connecting: 'กำลังเชื่อมต่อ',
            connected: 'เชื่อมต่อแล้ว',
            reconnecting: 'กำลังเชื่อมต่อใหม่',
            disconnected: 'ไม่เชื่อมต่อ'
        };

        return `
      <span class="connection-pill connection-pill--${status}">
        <span class="connection-pill__dot"></span>
        <span class="connection-pill__label">${labels[status] || status}</span>
      </span>
    `;
    },

    /**
     * Bed Card Component
     */
    BedCard(model) {
        if (!model) return '';

        const alertBadge = model.alertCount > 0
            ? `<span class="bed-card__alert-badge">${model.alertCount}</span>`
            : '';

        const confidenceTag = model.confidenceTag === 'low_confidence' && model.online
            ? `<span class="bed-card__confidence-tag">${Icons.alertTriangle} สัญญาณไม่ชัด</span>`
            : '';

        const metrics = Object.values(model.metrics).map(m =>
            this.MetricChip(m, model.confidenceTag === 'low_confidence', !model.online)
        ).join('');

        return `
      <div class="${model.cardClass}" data-bed-id="${model.bed_id}" onclick="App.navigateTo('patient', '${model.bed_id}')">
        ${alertBadge}
        <div class="bed-card__header">
          <div class="bed-card__patient-info">
            <div class="bed-card__patient-name">${model.patientName}</div>
            <div class="bed-card__bed-label">${model.label}</div>
          </div>
          ${this.StatusBadge(model.risk)}
        </div>
        <div class="bed-card__metrics">
          ${metrics}
        </div>
        <div class="bed-card__footer">
          <span class="bed-card__last-updated">${model.lastUpdated || 'ไม่ทราบ'}</span>
          ${confidenceTag}
        </div>
      </div>
    `;
    },

    /**
     * Alert Row Component
     */
    AlertRow(model, showQuickAck = true) {
        if (!model) return '';

        const ackButton = !model.isAcked && showQuickAck
            ? `<button class="alert-row__ack-btn" onclick="event.stopPropagation(); App.acknowledgeAlert('${model.event_id}')">
           ACK
         </button>`
            : '';

        const ackedLabel = model.isAcked
            ? `<span class="alert-row__acked-label">${Icons.check} รับทราบแล้ว</span>`
            : '';

        const severityIcon = model.severity === 'critical' ? Icons.alertCircle : Icons.alertTriangle;

        return `
      <div class="${model.rowClass}" data-event-id="${model.event_id}" onclick="App.navigateTo('alert-detail', '${model.event_id}')">
        <div class="alert-row__icon">
          ${severityIcon}
        </div>
        <div class="alert-row__content">
          <div class="alert-row__title">${model.title}</div>
          <div class="alert-row__meta">
            <span>${model.bedLabel}</span>
            <span class="alert-row__meta-divider"></span>
            <span>${model.timeFormatted}</span>
          </div>
        </div>
        <div class="alert-row__value">${model.keyValue}</div>
        <div class="alert-row__actions">
          ${ackButton}
          ${ackedLabel}
        </div>
      </div>
    `;
    },

    /**
     * Signal Quality Component
     */
    SignalQuality(level, value) {
        const label = {
            excellent: 'ดีมาก',
            good: 'ดี',
            fair: 'ปานกลาง',
            poor: 'อ่อน',
            unknown: 'ไม่ทราบ'
        };

        return `
      <div class="signal-quality signal-quality--${level}">
        <div class="signal-quality__bars">
          <span class="signal-quality__bar"></span>
          <span class="signal-quality__bar"></span>
          <span class="signal-quality__bar"></span>
          <span class="signal-quality__bar"></span>
        </div>
        <span class="signal-quality__label">${label[level]} ${value != null ? `(${value}%)` : ''}</span>
      </div>
    `;
    },

    /**
     * Empty State Component
     */
    EmptyState(icon, title, message) {
        return `
      <div class="empty-state">
        <div class="empty-state__icon">${icon}</div>
        <h3 class="empty-state__title">${title}</h3>
        <p class="empty-state__message">${message}</p>
      </div>
    `;
    },

    /**
     * Loading Component
     */
    Loading(text = 'กำลังโหลด...') {
        return `
      <div class="loading">
        <div class="loading__spinner"></div>
        <span class="loading__text">${text}</span>
      </div>
    `;
    },

    /**
     * Tabs Component
     */
    Tabs(tabs, activeTab, onClickFn) {
        return `
      <div class="tabs">
        ${tabs.map(tab => `
          <button 
            class="tab ${tab.id === activeTab ? 'tab--active' : ''}" 
            onclick="${onClickFn}('${tab.id}')"
          >
            ${tab.label}
            ${tab.count !== undefined ? `<span class="tab__count">${tab.count}</span>` : ''}
          </button>
        `).join('')}
      </div>
    `;
    },

    /**
     * Form Field Component
     */
    FormField(field, value) {
        const inputClass = field.error ? 'form-field__input form-field__input--error' : 'form-field__input';

        let input;
        if (field.type === 'select' && field.options) {
            input = `
        <select 
          class="${inputClass} form-field__select" 
          id="${field.key}" 
          name="${field.key}"
        >
          ${field.options.map(opt => `
            <option value="${opt.value}" ${opt.value === value ? 'selected' : ''}>
              ${opt.label}
            </option>
          `).join('')}
        </select>
      `;
        } else {
            input = `
        <input 
          type="${field.type || 'text'}" 
          class="${inputClass}"
          id="${field.key}"
          name="${field.key}"
          value="${value ?? ''}"
          ${field.min !== undefined ? `min="${field.min}"` : ''}
          ${field.max !== undefined ? `max="${field.max}"` : ''}
          ${field.step !== undefined ? `step="${field.step}"` : ''}
        />
      `;
        }

        return `
      <div class="form-field">
        <label class="form-field__label" for="${field.key}">${field.label}</label>
        ${input}
        ${field.helper ? `<span class="form-field__helper">${field.helper}</span>` : ''}
        ${field.error ? `<span class="form-field__error">${field.error}</span>` : ''}
      </div>
    `;
    },

    /**
     * Button Component
     */
    Button(text, variant = 'primary', size = '', attrs = '') {
        const classes = ['btn', `btn--${variant}`];
        if (size) classes.push(`btn--${size}`);

        return `<button class="${classes.join(' ')}" ${attrs}>${text}</button>`;
    }
};

// Make globally available
window.Components = Components;
