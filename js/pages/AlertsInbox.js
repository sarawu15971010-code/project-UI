/**
 * Page: Alerts Inbox
 * Shows all alerts with filtering and quick ACK
 */

const AlertsInboxPage = {
    filter: 'all',

    /**
     * Render the alerts inbox page
     */
    render() {
        const counts = store.selectors.getAlertCountBySeverity();
        const alerts = store.selectors.getFilteredAlerts(this.filter);

        const tabs = [
            { id: 'all', label: 'ทั้งหมด', count: counts.total },
            { id: 'critical', label: 'วิกฤต', count: counts.critical },
            { id: 'warning', label: 'เตือน', count: counts.warning },
            { id: 'acked', label: 'รับทราบแล้ว', count: counts.acked }
        ];

        return `
      <div class="page page--alerts-inbox">
        <div class="alerts-inbox__header">
          <div>
            <h1 class="page__title">การแจ้งเตือน</h1>
            <p class="page__subtitle">${counts.critical + counts.warning} รายการที่ยังไม่รับทราบ</p>
          </div>
        </div>

        <div class="alerts-inbox__tabs">
          ${Components.Tabs(tabs, this.filter, 'AlertsInboxPage.setFilter')}
        </div>

        <div class="alerts-inbox__list">
          ${this._renderAlerts(alerts)}
        </div>
      </div>
    `;
    },

    /**
     * Render alerts list
     */
    _renderAlerts(alerts) {
        if (alerts.length === 0) {
            const messages = {
                all: { title: 'ไม่มีการแจ้งเตือน', message: 'ยังไม่มีการแจ้งเตือนใดๆ' },
                critical: { title: 'ไม่มีการแจ้งเตือนวิกฤต', message: 'ไม่มีการแจ้งเตือนระดับวิกฤตที่ต้องดำเนินการ' },
                warning: { title: 'ไม่มีการแจ้งเตือน', message: 'ไม่มีการแจ้งเตือนระดับเตือนที่ต้องดำเนินการ' },
                acked: { title: 'ไม่มีประวัติ', message: 'ยังไม่มีการแจ้งเตือนที่รับทราบแล้ว' }
            };
            const msg = messages[this.filter] || messages.all;

            return Components.EmptyState(Icons.bell, msg.title, msg.message);
        }

        // Group alerts by date
        const grouped = this._groupByDate(alerts);
        let html = '';

        for (const [date, dateAlerts] of Object.entries(grouped)) {
            html += `
        <div class="alerts-inbox__date-divider">
          <span class="alerts-inbox__date-label">${date}</span>
        </div>
      `;

            dateAlerts.forEach(alert => {
                const model = UIStateAgent.buildAlertRowModel(alert);
                html += Components.AlertRow(model);
            });
        }

        return html;
    },

    /**
     * Group alerts by date
     */
    _groupByDate(alerts) {
        const groups = {};
        const today = new Date().toDateString();
        const yesterday = new Date(Date.now() - 86400000).toDateString();

        alerts.forEach(alert => {
            const date = new Date(alert.ts * 1000);
            const dateStr = date.toDateString();

            let label;
            if (dateStr === today) {
                label = 'วันนี้';
            } else if (dateStr === yesterday) {
                label = 'เมื่อวาน';
            } else {
                label = date.toLocaleDateString('th-TH', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                });
            }

            if (!groups[label]) {
                groups[label] = [];
            }
            groups[label].push(alert);
        });

        return groups;
    },

    /**
     * Set filter and re-render
     */
    setFilter(filter) {
        this.filter = filter;
        App.render();
    }
};

// Make globally available
window.AlertsInboxPage = AlertsInboxPage;
