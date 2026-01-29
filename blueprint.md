# UX/UI Blueprint (v0) - Bedridden Patient Monitoring
Transport: WebSocket realtime
Sensors: mmWave + thermal (aggregated by ESP32-S2)
Goal: realtime monitoring + abnormal detection + socket alert push

---

## 0) Product Goals (v0)
1) Show realtime vitals/metrics per bed/patient
2) Highlight abnormal states with clear severity
3) Provide alert inbox + acknowledgement workflow
4) Basic settings UI for thresholds (schema-ready)
5) Operate safely: show offline + low confidence states

## 0.1 Non-Goals (v0)
- Medical diagnosis claims (no "diagnose arrhythmia")
- Full billing/subscription flows
- Complex historical analytics (keep minimal logs)

---

## 1) Roles
- Caregiver: view status, receive alerts, acknowledge
- Admin (optional v0): manage beds/devices (can be mocked)

---

## 2) Information Architecture (Sitemap)
### Primary
1) Dashboard (Beds Overview)
2) Patient Detail
3) Alerts Inbox
4) Alert Detail

### Secondary
5) Settings (Thresholds/config)
6) Connection/Device Health (optional v0)

---

## 3) Core Screens (Detailed Specs)

### 3.1 Dashboard (Beds Overview)
Purpose: In 2 seconds, identify who is highest risk.

Layout:
- Top bar: App name + connection status pill
- Search/filter (optional): by risk / online / bed label
- Bed cards grid/list:
  - Patient name + bed label
  - Status badge: Normal/Warning/Critical/Offline
  - Metrics chips:
    - RR (breaths/min)
    - HR (bpm) (optional if available)
    - Temp (°C)
    - Motion (0-100)
  - Last updated: "x sec ago"
  - Confidence tag: "low confidence" when signal_q < 40
  - Alert count badge on card

Interactions:
- Tap/click bed card -> Patient Detail

Empty states:
- No beds: show "Add device" (v0 can show placeholder)
- Disconnected: show banner "Reconnecting..."

---

### 3.2 Patient Detail
Purpose: See latest readings + recent alerts + context.

Layout:
- Header: back + patient name + status badge
- Section A: Live Metrics (big numbers)
  - RR, HR, Temp, Motion, Presence
  - Signal quality indicator
- Section B: Alert Timeline (latest first)
  - Each row: severity icon + title + time + ack status
- Section C (optional): Simple charts placeholder
  - "Charts coming soon" or last 60 points sparkline

Interactions:
- Tap alert row -> Alert Detail
- If offline: freeze values, show "--" and last known time

---

### 3.3 Alerts Inbox
Purpose: Triage and respond quickly.

Layout:
- Tabs or filters:
  - All | Critical | Warning | Acked
- List items:
  - severity icon
  - code/title
  - patient/bed
  - timestamp
  - key value (e.g., rr=7.8)
  - ack status

Interactions:
- Click item -> Alert Detail
- Quick ACK button (optional): ack from list

---

### 3.4 Alert Detail
Purpose: Explain what happened and let caregiver act.

Layout:
- Header: Alert title + severity
- What triggered:
  - code
  - thresholds: e.g. rr < 8 for 60 sec
- Snapshot values:
  - rr/hr/temp/motion/signal_q
- Actions:
  - ACK (primary)
  - Mark false alarm (secondary, optional v0)
  - Call/SMS shortcuts (future)

Copywriting rules:
- Avoid "diagnosis"
- Use "เฝ้าระวัง" / "คัดกรอง" words for sensitive items

---

### 3.5 Settings (Thresholds/config) [Schema-ready]
Purpose: Allow user to customize thresholds later; v0 UI supports it even if backend ignores.

Layout:
- Select bed/patient
- Form fields:
  - immobile_minutes (default 45)
  - rr_low_threshold (default 8)
  - rr_low_window_sec (default 60)
  - temp_threshold (default 38.0) (screening)
  - temp_window_sec (default 120)
  - offline_sec (default 120)
  - cooldown_sec (default 300)
- Patient meta (optional fields, schema only):
  - patient_group adult/elderly/child
  - age, weight_kg, height_cm
- Save button

Validation:
- Range check (min/max)
- Show tooltip: "ค่าเริ่มต้นแนะนำ"

---

## 4) UI States (Must Support)
### Connection
- connecting / connected / reconnecting / disconnected

### Bed risk
- normal / warning / critical / offline

### Data confidence
- ok / low_confidence (signal_q < 40)

### Alert lifecycle (v0)
- new (unacked)
- acked

---

## 5) WebSocket Protocol (v0)

### 5.1 Incoming: telemetry
```json
{
  "type":"telemetry",
  "device_id":"DEV-S2-001",
  "bed_id":"BED-01",
  "ts":1738123456,
  "presence":true,
  "motion":12,
  "rr":14.2,
  "hr":78,
  "temp_est":37.6,
  "signal_q":65,
  "config_hint":{
    "patient_group":"adult",
    "age":68,
    "weight_kg":62,
    "height_cm":165
  }
}
5.2 Incoming: alert
{
  "type":"alert",
  "event_id":"EVT-0001",
  "bed_id":"BED-01",
  "ts":1738123555,
  "severity":"critical",
  "code":"RR_LOW",
  "title":"อัตราการหายใจต่ำ",
  "detail":{"rr":7.8,"window_sec":60,"signal_q":62},
  "ack":{"status":"new","by":null,"at":null}
}
5.3 Outgoing: ack
{ "type":"ack", "event_id":"EVT-0001", "by":"caregiver_1" }
5.4 Outgoing: config (optional)
{
  "type":"config",
  "bed_id":"BED-01",
  "patient_group":"adult",
  "patient_meta":{"age":68,"weight_kg":62,"height_cm":165},
  "rules":{
    "immobile_minutes":45,
    "rr_low_threshold":8,
    "rr_low_window_sec":60,
    "temp_threshold":38.0,
    "temp_window_sec":120,
    "offline_sec":120,
    "cooldown_sec":300
  }
}
6) Event Codes + Severity Guidance
IMMOBILE_45M: critical

RR_LOW: critical

TEMP_HIGH: warning (or critical if very high)

ARRHYTHMIA_SUSPECT: warning (never claim diagnosis)

DEVICE_OFFLINE: warning/critical (based on use case)

7) Visual Guidelines (recommended)
Large typography for vitals

Color system:

normal: green

warning: amber

critical: red

offline: gray

Accessibility:

Do not rely on color only: add icon + label

Minimum 14–16px base text for caregivers

8) Component Library (UI building blocks)
StatusBadge(severity)

MetricChip(label, value, unit, confidenceTag)

BedCard(model)

AlertRow(model)

ConnectionBanner(status)

Toast(message)

FormField(label, value, helperText)

9) Microcopy (Thai)
Offline: "อุปกรณ์ไม่ส่งข้อมูล"

Low confidence: "สัญญาณไม่ชัด"

Temp screening: "อุณหภูมิสูง (คัดกรอง) แนะนำวัดซ้ำด้วยเทอร์โมมิเตอร์"

Arrhythmia: "ชีพจรผิดปกติ (เฝ้าระวัง)"

10) Definition of Done (UI v0)
WS connects/reconnects + shows status

Dashboard updates metrics live

Alerts appear in inbox and elevate bed severity

ACK works and updates UI state

Offline state is visible and overrides metric display

Low confidence tag appears when signal_q < 40


---

## โบนัส: “Prompt” ให้เพื่อนเจ้าเอาไปป้อน AI ทำ UX/UI (เร็วแบบขี้โกง)
เอาอันนี้ส่งให้เขาเลย:

```txt
You are a senior UX/UI designer. Create a Figma-ready UI for a realtime bedridden patient monitoring web app.
Requirements:
- Screens: Dashboard (bed cards), Patient Detail, Alerts Inbox, Alert Detail, Settings (thresholds schema-ready).
- Real-time data comes from WebSocket messages: telemetry, alert; user sends ack, config.
- Must support states: connected/reconnecting/offline, normal/warning/critical/offline, low confidence (signal_q < 40).
- UI should be medical-dashboard style: large vitals, clear severity, accessible labels.
- Provide: color tokens, components (StatusBadge, MetricChip, BedCard, AlertRow, ConnectionBanner), and a clickable prototype flow.
Use the schema and event codes exactly as provided in the docs.
Output: page list + component list + layout notes + microcopy in Thai.