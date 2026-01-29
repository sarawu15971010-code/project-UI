/**
 * Main Application
 * Entry point, routing, and app initialization
 */

const App = {
    rootElement: null,
    currentPage: 'dashboard',
    pageParams: null,

    /**
     * Initialize the application
     */
    init() {
        this.rootElement = document.getElementById('app');

        if (!this.rootElement) {
            console.error('[App] Root element #app not found');
            return;
        }

        // Initialize all agents
        this._initAgents();

        // Set up store subscription
        store.subscribe(() => this.render());

        // Set up ACK callbacks
        ACKAgent.onAckSuccess = (alert) => {
            Toast.success(`รับทราบแล้ว: ${alert.title}`);
        };

        // Set up Alert notification
        AlertInboxAgent.onNewAlert = (alert) => {
            if (alert.severity === 'critical') {
                Toast.error(`🚨 ${alert.title} - ${alert.bed_id}`, 0); // Permanent until dismissed
            } else {
                Toast.warning(`⚠️ ${alert.title} - ${alert.bed_id}`);
            }
        };

        // Initial render
        this.render();

        // Connect to WebSocket
        const wsUrl = this._getWebSocketUrl();
        WSConnectionAgent.connect(wsUrl);

        console.log('[App] Initialized');
    },

    /**
     * Initialize all agents
     */
    _initAgents() {
        TelemetryAgent.init();
        AlertInboxAgent.init();
        ACKAgent.init();
        ConfigAgent.init();
    },

    /**
     * Get WebSocket URL (can be configured)
     */
    _getWebSocketUrl() {
        // Check for URL parameter
        const params = new URLSearchParams(window.location.search);
        if (params.has('ws')) {
            return params.get('ws');
        }

        // Default to localhost for development
        return 'ws://localhost:8080';
    },

    /**
     * Navigate to a page
     */
    navigateTo(page, params = null) {
        this.currentPage = page;
        this.pageParams = params;

        // Update page-specific state
        switch (page) {
            case 'patient':
                PatientDetailPage.setBedId(params);
                break;
            case 'alert-detail':
                AlertDetailPage.setEventId(params);
                break;
            case 'settings':
                SettingsPage.setBedId(params);
                break;
        }

        this.render();

        // Scroll to top
        window.scrollTo(0, 0);
    },

    /**
     * Render the application
     */
    render() {
        const state = store.getState();
        const alertCount = store.selectors.getActiveAlertCount();

        let pageContent;
        switch (this.currentPage) {
            case 'patient':
                pageContent = PatientDetailPage.render();
                break;
            case 'alerts':
                pageContent = AlertsInboxPage.render();
                break;
            case 'alert-detail':
                pageContent = AlertDetailPage.render();
                break;
            case 'settings':
                pageContent = SettingsPage.render();
                break;
            default:
                pageContent = DashboardPage.render();
        }

        this.rootElement.innerHTML = `
      <div class="app">
        <header class="app__header">
          <nav class="app__nav">
            <div class="app__logo" onclick="App.navigateTo('dashboard')" style="cursor: pointer;">
              ${Icons.logo}
              <span class="app__logo-text">BedMonitor</span>
            </div>
            
            <div class="app__nav-links">
              <button 
                class="app__nav-link ${this.currentPage === 'dashboard' ? 'app__nav-link--active' : ''}"
                onclick="App.navigateTo('dashboard')"
              >
                ${Icons.home}
                <span>แดชบอร์ด</span>
              </button>
              
              <button 
                class="app__nav-link ${this.currentPage === 'alerts' ? 'app__nav-link--active' : ''}"
                onclick="App.navigateTo('alerts')"
              >
                ${Icons.bell}
                <span>แจ้งเตือน</span>
                ${alertCount > 0 ? `<span class="app__nav-link__badge">${alertCount}</span>` : ''}
              </button>
              
              <button 
                class="app__nav-link ${this.currentPage === 'settings' ? 'app__nav-link--active' : ''}"
                onclick="App.navigateTo('settings')"
              >
                ${Icons.settings}
                <span>ตั้งค่า</span>
              </button>
              
              ${Components.ConnectionPill(state.connection.status)}
            </div>
          </nav>
        </header>
        
        <main class="app__content">
          ${pageContent}
        </main>
      </div>
    `;
    },

    /**
     * Acknowledge an alert (called from AlertRow)
     */
    async acknowledgeAlert(eventId) {
        await ACKAgent.acknowledge(eventId);
        this.render();
    }
};

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});

// Make globally available
window.App = App;
