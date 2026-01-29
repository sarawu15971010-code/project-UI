/**
 * Global Store - Reactive State Management
 * Bedridden Patient Monitoring UI
 */

// Initial state based on agents.md specification
const initialState = {
  connection: {
    status: 'disconnected', // 'connecting' | 'connected' | 'reconnecting' | 'disconnected'
    lastConnectedAt: null,
    lastMessageAt: null,
    error: null
  },
  beds: {
    byId: {},
    order: []
  },
  alerts: {
    list: [],
    byId: {},
    byBed: {}
  },
  config: {
    byBed: {}
  },
  ui: {
    currentPage: 'dashboard',
    selectedBedId: null,
    selectedAlertId: null,
    alertFilter: 'all', // 'all' | 'critical' | 'warning' | 'acked'
    searchQuery: ''
  }
};

// Deep clone helper
function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// Create reactive store
function createStore(initialState) {
  let state = deepClone(initialState);
  const listeners = new Set();

  return {
    getState() {
      return state;
    },

    setState(updater) {
      const newState = typeof updater === 'function' 
        ? updater(state) 
        : { ...state, ...updater };
      state = newState;
      this.notify();
    },

    // Update a specific path in state
    update(path, value) {
      const keys = path.split('.');
      const newState = deepClone(state);
      let current = newState;
      
      for (let i = 0; i < keys.length - 1; i++) {
        if (current[keys[i]] === undefined) {
          current[keys[i]] = {};
        }
        current = current[keys[i]];
      }
      
      current[keys[keys.length - 1]] = value;
      state = newState;
      this.notify();
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    notify() {
      listeners.forEach(listener => listener(state));
    },

    // Selectors
    selectors: {
      // Connection
      getConnectionStatus: () => state.connection.status,
      isConnected: () => state.connection.status === 'connected',
      
      // Beds
      getAllBeds: () => state.beds.order.map(id => state.beds.byId[id]),
      getBedById: (id) => state.beds.byId[id],
      getOnlineBeds: () => state.beds.order
        .map(id => state.beds.byId[id])
        .filter(bed => bed.online),
      
      // Filtered beds based on search and risk
      getFilteredBeds: (filter = 'all', search = '') => {
        let beds = state.beds.order.map(id => state.beds.byId[id]);
        
        // Apply risk filter
        if (filter !== 'all') {
          beds = beds.filter(bed => bed.risk === filter);
        }
        
        // Apply search
        if (search) {
          const q = search.toLowerCase();
          beds = beds.filter(bed => 
            bed.patientName?.toLowerCase().includes(q) ||
            bed.label?.toLowerCase().includes(q) ||
            bed.bed_id?.toLowerCase().includes(q)
          );
        }
        
        // Sort: critical first, then warning, then normal, then offline
        const riskOrder = { critical: 0, warning: 1, normal: 2, offline: 3 };
        beds.sort((a, b) => (riskOrder[a.risk] || 3) - (riskOrder[b.risk] || 3));
        
        return beds;
      },
      
      // Alerts
      getAllAlerts: () => state.alerts.list,
      getAlertById: (id) => state.alerts.byId[id],
      getAlertsByBed: (bedId) => (state.alerts.byBed[bedId] || [])
        .map(id => state.alerts.byId[id]),
      getActiveAlerts: () => state.alerts.list.filter(a => a.ack?.status === 'new'),
      getActiveAlertCount: () => state.alerts.list.filter(a => a.ack?.status === 'new').length,
      
      // Filtered alerts
      getFilteredAlerts: (filter = 'all') => {
        let alerts = [...state.alerts.list];
        
        switch (filter) {
          case 'critical':
            alerts = alerts.filter(a => a.severity === 'critical' && a.ack?.status === 'new');
            break;
          case 'warning':
            alerts = alerts.filter(a => a.severity === 'warning' && a.ack?.status === 'new');
            break;
          case 'acked':
            alerts = alerts.filter(a => a.ack?.status === 'acked');
            break;
          default:
            // all - no filter
            break;
        }
        
        // Sort by timestamp (newest first)
        alerts.sort((a, b) => b.ts - a.ts);
        
        return alerts;
      },
      
      getAlertCountBySeverity: () => {
        const counts = { critical: 0, warning: 0, acked: 0, total: 0 };
        state.alerts.list.forEach(alert => {
          if (alert.ack?.status === 'acked') {
            counts.acked++;
          } else {
            counts[alert.severity] = (counts[alert.severity] || 0) + 1;
          }
          counts.total++;
        });
        return counts;
      },
      
      // Config
      getConfigByBed: (bedId) => state.config.byBed[bedId] || getDefaultConfig(),
      
      // UI
      getCurrentPage: () => state.ui.currentPage,
      getSelectedBed: () => state.beds.byId[state.ui.selectedBedId],
      getSelectedAlert: () => state.alerts.byId[state.ui.selectedAlertId]
    }
  };
}

// Default configuration values (from blueprint.md)
function getDefaultConfig() {
  return {
    immobile_minutes: 45,
    rr_low_threshold: 8,
    rr_low_window_sec: 60,
    temp_threshold: 38.0,
    temp_window_sec: 120,
    offline_sec: 120,
    cooldown_sec: 300,
    patient_group: 'adult',
    patient_meta: {
      age: null,
      weight_kg: null,
      height_cm: null
    }
  };
}

// Create and export the global store
const store = createStore(initialState);

// Make store globally available
window.store = store;

// Export for ES modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { store, createStore, getDefaultConfig };
}
