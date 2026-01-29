/**
 * Page: Settings
 * Configure thresholds and patient metadata for a bed
 */

const SettingsPage = {
    bedId: null,
    formData: null,
    saved: false,

    /**
     * Set the bed ID to configure
     */
    setBedId(bedId) {
        this.bedId = bedId;
        this.formData = ConfigAgent.getConfig(bedId);
        this.saved = false;
    },

    /**
     * Render the settings page
     */
    render() {
        const state = store.getState();
        const beds = store.selectors.getAllBeds();

        // If no bed selected and beds exist, show selector
        if (!this.bedId && beds.length > 0) {
            return this._renderBedSelector(beds);
        }

        if (!this.bedId) {
            return Components.EmptyState(Icons.settings, 'ไม่มีเตียง', 'ยังไม่มีเตียงให้ตั้งค่า');
        }

        const bed = state.beds.byId[this.bedId];
        const fields = ConfigAgent.getFieldsMeta();

        return `
      <div class="page page--settings">
        <button class="page__back" onclick="App.navigateTo('dashboard')">
          ${Icons.arrowLeft} กลับไปแดชบอร์ด
        </button>

        <div class="page__header">
          <div>
            <h1 class="page__title">การตั้งค่า</h1>
            <p class="page__subtitle">${bed?.patientName || this.bedId} - ${bed?.label || ''}</p>
          </div>
        </div>

        ${this.saved ? this._renderSavedMessage() : ''}

        <form class="settings__form" onsubmit="SettingsPage.handleSubmit(event)">
          ${this._renderPatientSection()}
          ${this._renderThresholdSection(fields)}
          ${this._renderAdvancedSection(fields)}
          
          <div class="settings__actions">
            <button type="submit" class="btn btn--primary">
              ${Icons.check} บันทึกการตั้งค่า
            </button>
            <button type="button" class="btn btn--secondary" onclick="SettingsPage.resetToDefaults()">
              รีเซ็ตเป็นค่าเริ่มต้น
            </button>
          </div>
        </form>
      </div>
    `;
    },

    /**
     * Render bed selector
     */
    _renderBedSelector(beds) {
        return `
      <div class="page page--settings">
        <div class="page__header">
          <h1 class="page__title">การตั้งค่า</h1>
          <p class="page__subtitle">เลือกเตียงที่ต้องการตั้งค่า</p>
        </div>

        <div class="settings__form">
          <div class="form-field">
            <label class="form-field__label">เลือกเตียง</label>
            <select 
              class="form-field__input form-field__select" 
              onchange="SettingsPage.selectBed(this.value)"
            >
              <option value="">-- เลือกเตียง --</option>
              ${beds.map(bed => `
                <option value="${bed.bed_id}">
                  ${bed.label} - ${bed.patientName}
                </option>
              `).join('')}
            </select>
          </div>
        </div>
      </div>
    `;
    },

    /**
     * Render patient info section
     */
    _renderPatientSection() {
        const groups = ConfigAgent.getPatientGroups();

        return `
      <div class="settings__section">
        <h2 class="settings__section-title">ข้อมูลผู้ป่วย</h2>
        <p class="settings__section-desc">ข้อมูลนี้ใช้ปรับค่าเริ่มต้นให้เหมาะสม</p>
        
        <div class="settings__fields">
          ${Components.FormField({
            key: 'patient_group',
            label: 'กลุ่มผู้ป่วย',
            type: 'select',
            options: groups
        }, this.formData.patient_group)}
          
          <div class="settings__row">
            ${Components.FormField({
            key: 'age',
            label: 'อายุ (ปี)',
            type: 'number',
            min: 0,
            max: 150
        }, this.formData.patient_meta?.age)}
            
            ${Components.FormField({
            key: 'weight_kg',
            label: 'น้ำหนัก (กก.)',
            type: 'number',
            min: 0,
            max: 300,
            step: 0.1
        }, this.formData.patient_meta?.weight_kg)}
          </div>
        </div>
      </div>
    `;
    },

    /**
     * Render threshold section
     */
    _renderThresholdSection(fields) {
        const thresholdFields = fields.filter(f =>
            ['immobile_minutes', 'rr_low_threshold', 'temp_threshold'].includes(f.key)
        );

        return `
      <div class="settings__section">
        <h2 class="settings__section-title">ค่า Threshold แจ้งเตือน</h2>
        <p class="settings__section-desc">กำหนดค่าที่จะทริกเกอร์การแจ้งเตือน</p>
        
        <div class="settings__fields">
          ${thresholdFields.map(field =>
            Components.FormField(field, this.formData[field.key])
        ).join('')}
        </div>
      </div>
    `;
    },

    /**
     * Render advanced section
     */
    _renderAdvancedSection(fields) {
        const advancedFields = fields.filter(f =>
            ['rr_low_window_sec', 'temp_window_sec', 'offline_sec', 'cooldown_sec'].includes(f.key)
        );

        return `
      <div class="settings__section">
        <h2 class="settings__section-title">การตั้งค่าขั้นสูง</h2>
        <p class="settings__section-desc">ปรับช่วงเวลาและ cooldown</p>
        
        <div class="settings__fields">
          <div class="settings__row">
            ${advancedFields.slice(0, 2).map(field =>
            Components.FormField(field, this.formData[field.key])
        ).join('')}
          </div>
          <div class="settings__row">
            ${advancedFields.slice(2).map(field =>
            Components.FormField(field, this.formData[field.key])
        ).join('')}
          </div>
        </div>
      </div>
    `;
    },

    /**
     * Render saved message
     */
    _renderSavedMessage() {
        return `
      <div class="settings__saved-message mb-6">
        ${Icons.checkCircle}
        บันทึกการตั้งค่าเรียบร้อยแล้ว
      </div>
    `;
    },

    /**
     * Handle form submission
     */
    handleSubmit(event) {
        event.preventDefault();

        const formData = new FormData(event.target);
        const config = {
            patient_group: formData.get('patient_group'),
            patient_meta: {
                age: formData.get('age') ? Number(formData.get('age')) : null,
                weight_kg: formData.get('weight_kg') ? Number(formData.get('weight_kg')) : null,
                height_cm: this.formData.patient_meta?.height_cm || null
            },
            immobile_minutes: Number(formData.get('immobile_minutes')),
            rr_low_threshold: Number(formData.get('rr_low_threshold')),
            rr_low_window_sec: Number(formData.get('rr_low_window_sec')),
            temp_threshold: Number(formData.get('temp_threshold')),
            temp_window_sec: Number(formData.get('temp_window_sec')),
            offline_sec: Number(formData.get('offline_sec')),
            cooldown_sec: Number(formData.get('cooldown_sec'))
        };

        const result = ConfigAgent.saveConfig(this.bedId, config);

        if (result.success) {
            this.formData = config;
            this.saved = true;
            Toast.success('บันทึกการตั้งค่าเรียบร้อย');
            App.render();
        } else {
            Toast.error('ไม่สามารถบันทึกได้: ' + result.errors.join(', '));
        }
    },

    /**
     * Reset to default values
     */
    resetToDefaults() {
        ConfigAgent.resetConfig(this.bedId);
        this.formData = ConfigAgent.getConfig(this.bedId);
        Toast.info('รีเซ็ตเป็นค่าเริ่มต้นแล้ว');
        App.render();
    },

    /**
     * Select a bed from dropdown
     */
    selectBed(bedId) {
        if (bedId) {
            this.setBedId(bedId);
            App.render();
        }
    }
};

// Make globally available
window.SettingsPage = SettingsPage;
