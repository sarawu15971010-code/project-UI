/**
 * Page: Dashboard (Beds Overview)
 * Shows all bed cards with real-time updates
 */

const DashboardPage = {
    filter: 'all',
    searchQuery: '',

    /**
     * Render the dashboard page
     */
    render() {
        const state = store.getState();
        const beds = store.selectors.getFilteredBeds(this.filter, this.searchQuery);
        const connectionStatus = state.connection.status;
        const alertCount = store.selectors.getActiveAlertCount();

        return `
      <div class="page page--dashboard">
        ${Components.ConnectionBanner(connectionStatus)}
        
        <div class="page__header">
          <div>
            <h1 class="page__title">แดชบอร์ด</h1>
            <p class="page__subtitle">${beds.length} เตียง • ${alertCount} การแจ้งเตือนที่ยังไม่รับทราบ</p>
          </div>
        </div>

        <div class="dashboard__filters">
          <div class="dashboard__search">
            <span class="dashboard__search-icon">${Icons.search}</span>
            <input 
              type="text" 
              class="dashboard__search-input" 
              placeholder="ค้นหาผู้ป่วยหรือเตียง..."
              value="${this.searchQuery}"
              oninput="DashboardPage.onSearch(this.value)"
            />
          </div>
          <div class="dashboard__filter-btns">
            ${this._renderFilterButtons()}
          </div>
        </div>

        <div class="dashboard__grid">
          ${this._renderBeds(beds)}
        </div>
      </div>
    `;
    },

    /**
     * Render filter buttons
     */
    _renderFilterButtons() {
        const filters = [
            { id: 'all', label: 'ทั้งหมด' },
            { id: 'critical', label: 'วิกฤต' },
            { id: 'warning', label: 'เตือน' },
            { id: 'offline', label: 'ออฟไลน์' }
        ];

        return filters.map(f => `
      <button 
        class="btn btn--sm ${f.id === this.filter ? 'btn--primary' : 'btn--secondary'}"
        onclick="DashboardPage.setFilter('${f.id}')"
      >
        ${f.label}
      </button>
    `).join('');
    },

    /**
     * Render bed cards
     */
    _renderBeds(beds) {
        if (beds.length === 0) {
            if (this.searchQuery || this.filter !== 'all') {
                return Components.EmptyState(
                    Icons.search,
                    'ไม่พบผลลัพธ์',
                    'ลองเปลี่ยนเงื่อนไขการค้นหาหรือตัวกรอง'
                );
            }
            return Components.EmptyState(
                Icons.bed,
                'ยังไม่มีเตียง',
                'รอรับข้อมูลจากอุปกรณ์...'
            );
        }

        return beds.map(bed => {
            const model = UIStateAgent.buildBedCardModel(bed);
            return Components.BedCard(model);
        }).join('');
    },

    /**
     * Set filter and re-render
     */
    setFilter(filter) {
        this.filter = filter;
        App.render();
    },

    /**
     * Handle search input
     */
    onSearch(query) {
        this.searchQuery = query;
        App.render();
    }
};

// Make globally available
window.DashboardPage = DashboardPage;
