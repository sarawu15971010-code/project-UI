/**
 * Config/Settings Agent
 * Manages threshold settings per bed
 */

const ConfigAgent = {
    STORAGE_KEY: 'bedridden_config',

    /**
     * Initialize config agent - load from localStorage
     */
    init() {
        this._loadFromStorage();
        console.log('[Config] Agent initialized');
    },

    /**
     * Get default configuration
     */
    getDefaults() {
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
    },

    /**
     * Get config for a bed (with defaults)
     */
    getConfig(bedId) {
        const state = store.getState();
        const bedConfig = state.config.byBed[bedId];

        if (!bedConfig) {
            return this.getDefaults();
        }

        // Merge with defaults
        return {
            ...this.getDefaults(),
            ...bedConfig,
            patient_meta: {
                ...this.getDefaults().patient_meta,
                ...(bedConfig.patient_meta || {})
            }
        };
    },

    /**
     * Save config for a bed
     */
    saveConfig(bedId, config) {
        // Validate
        const errors = this._validate(config);
        if (errors.length > 0) {
            console.warn('[Config] Validation errors:', errors);
            return { success: false, errors };
        }

        // Update store
        store.update(`config.byBed.${bedId}`, config);

        // Save to localStorage
        this._saveToStorage();

        // Optionally send to server
        this._sendToServer(bedId, config);

        console.log('[Config] Saved config for', bedId);
        return { success: true, errors: [] };
    },

    /**
     * Validate config values
     */
    _validate(config) {
        const errors = [];

        if (config.immobile_minutes !== undefined) {
            if (config.immobile_minutes < 5 || config.immobile_minutes > 180) {
                errors.push('immobile_minutes must be between 5 and 180');
            }
        }

        if (config.rr_low_threshold !== undefined) {
            if (config.rr_low_threshold < 4 || config.rr_low_threshold > 20) {
                errors.push('rr_low_threshold must be between 4 and 20');
            }
        }

        if (config.temp_threshold !== undefined) {
            if (config.temp_threshold < 35 || config.temp_threshold > 42) {
                errors.push('temp_threshold must be between 35 and 42');
            }
        }

        if (config.offline_sec !== undefined) {
            if (config.offline_sec < 30 || config.offline_sec > 600) {
                errors.push('offline_sec must be between 30 and 600');
            }
        }

        if (config.cooldown_sec !== undefined) {
            if (config.cooldown_sec < 60 || config.cooldown_sec > 3600) {
                errors.push('cooldown_sec must be between 60 and 3600');
            }
        }

        return errors;
    },

    /**
     * Send config to server (optional)
     */
    _sendToServer(bedId, config) {
        const message = {
            type: 'config',
            bed_id: bedId,
            patient_group: config.patient_group,
            patient_meta: config.patient_meta,
            rules: {
                immobile_minutes: config.immobile_minutes,
                rr_low_threshold: config.rr_low_threshold,
                rr_low_window_sec: config.rr_low_window_sec,
                temp_threshold: config.temp_threshold,
                temp_window_sec: config.temp_window_sec,
                offline_sec: config.offline_sec,
                cooldown_sec: config.cooldown_sec
            }
        };

        // Send if connected (fire and forget for v0)
        WSConnectionAgent.send(message);
    },

    /**
     * Load config from localStorage
     */
    _loadFromStorage() {
        try {
            const stored = localStorage.getItem(this.STORAGE_KEY);
            if (stored) {
                const data = JSON.parse(stored);
                store.update('config.byBed', data.byBed || {});
                console.log('[Config] Loaded from storage');
            }
        } catch (error) {
            console.error('[Config] Failed to load from storage:', error);
        }
    },

    /**
     * Save config to localStorage
     */
    _saveToStorage() {
        try {
            const state = store.getState();
            const data = {
                byBed: state.config.byBed
            };
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data));
        } catch (error) {
            console.error('[Config] Failed to save to storage:', error);
        }
    },

    /**
     * Reset config to defaults for a bed
     */
    resetConfig(bedId) {
        store.update(`config.byBed.${bedId}`, this.getDefaults());
        this._saveToStorage();
        console.log('[Config] Reset to defaults for', bedId);
    },

    /**
     * Get field metadata for form rendering
     */
    getFieldsMeta() {
        return [
            {
                key: 'immobile_minutes',
                label: 'เวลาไม่เคลื่อนไหว (นาที)',
                type: 'number',
                min: 5,
                max: 180,
                step: 5,
                helper: 'แจ้งเตือนเมื่อไม่เคลื่อนไหวเกินเวลานี้'
            },
            {
                key: 'rr_low_threshold',
                label: 'อัตราหายใจต่ำสุด (ครั้ง/นาที)',
                type: 'number',
                min: 4,
                max: 20,
                step: 1,
                helper: 'ค่าเริ่มต้นแนะนำ: 8'
            },
            {
                key: 'rr_low_window_sec',
                label: 'ช่วงเวลาตรวจสอบ RR (วินาที)',
                type: 'number',
                min: 30,
                max: 300,
                step: 10,
                helper: 'ระยะเวลาที่ต้องต่ำกว่า threshold ก่อนแจ้งเตือน'
            },
            {
                key: 'temp_threshold',
                label: 'อุณหภูมิสูงสุด (°C)',
                type: 'number',
                min: 35,
                max: 42,
                step: 0.1,
                helper: 'คัดกรองเบื้องต้น แนะนำวัดซ้ำด้วยเทอร์โมมิเตอร์'
            },
            {
                key: 'temp_window_sec',
                label: 'ช่วงเวลาตรวจสอบอุณหภูมิ (วินาที)',
                type: 'number',
                min: 30,
                max: 300,
                step: 10,
                helper: ''
            },
            {
                key: 'offline_sec',
                label: 'เวลาก่อนถือว่า Offline (วินาที)',
                type: 'number',
                min: 30,
                max: 600,
                step: 30,
                helper: 'เมื่อไม่ได้รับข้อมูลเกินเวลานี้'
            },
            {
                key: 'cooldown_sec',
                label: 'ช่วงพัก Alert (วินาที)',
                type: 'number',
                min: 60,
                max: 3600,
                step: 60,
                helper: 'ไม่แจ้งเตือนซ้ำภายในช่วงเวลานี้'
            }
        ];
    },

    /**
     * Get patient group options
     */
    getPatientGroups() {
        return [
            { value: 'adult', label: 'ผู้ใหญ่' },
            { value: 'elderly', label: 'ผู้สูงอายุ' },
            { value: 'child', label: 'เด็ก' }
        ];
    }
};

// Make globally available
window.ConfigAgent = ConfigAgent;
