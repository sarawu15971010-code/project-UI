# Bedridden Monitoring UI Agents (v0)
Project: Bedridden Patient Monitoring (ESP32-S2 + mmWave/thermal) via WebSocket
Owner: JT + Friend
Timezone: Asia/Bangkok (UTC+7)

## 0) Purpose
Define UI-side "agents" (modules/roles) that handle:
- Real-time telemetry stream
- Alert generation display and acknowledgement workflow
- Settings/config editing (schema-ready)
- Connection resilience and offline states

These agents are UI implementation concepts (not AI models). They help split responsibilities cleanly.

---

## 1) Agent: WS Connection Agent
### Responsibility
- Establish and maintain WebSocket connection to server
- Handle reconnect with exponential backoff
- Emit connection state events to UI

### Inputs
- WS_URL (e.g., wss://server/ws)
- Auth token (optional, future)

### Outputs (to UI Store)
- connection.status: `connecting | connected | reconnecting | disconnected`
- connection.lastConnectedAt (ts)
- connection.lastMessageAt (ts)
- connection.error (string)

### Rules
- If no message received for > `offline_sec` (default 120s), set `bed.online=false` (unless server explicitly says online)

### Edge Cases
- Rapid connect/disconnect: apply jitter + max retry interval cap
- Browser tab background throttling: use "lastMessageAt" and show banner

---

## 2) Agent: Telemetry Ingest Agent
### Responsibility
- Parse incoming `telemetry` messages
- Normalize values and update "latest per bed"
- Track last_seen per bed
- Compute UI-friendly derived metrics

### Inputs
- WS message type `telemetry`

### Outputs (to UI Store)
- beds[bed_id].latestTelemetry
- beds[bed_id].online (derived from last_seen)
- beds[bed_id].risk (derived: normal/warning/critical/offline)
- beds[bed_id].confidenceTag (`ok | low_confidence`)

### Derived Metrics (UI-only)
- confidenceTag = `low_confidence` if signal_q < 40
- showValue(x) = "--" if offline
- last_seen_age_sec = now - telemetry.ts
- basic risk:
  - offline overrides everything
  - else if there exists active critical alert => critical
  - else if active warning => warning
  - else normal

---

## 3) Agent: Alert Inbox Agent
### Responsibility
- Maintain alert list
- Deduplicate events by event_id
- Provide filters/sorting
- Manage "active vs acknowledged"

### Inputs
- WS message type `alert`
- Optional WS message type `alert_update` (future)

### Outputs (to UI Store)
- alerts.list (sorted newest first)
- alerts.byBed[bed_id]
- alerts.activeCountBySeverity
- beds[bed_id].activeSeverity

### Rules
- An alert is "active" if ack.status == "new" (v0)
- If a new alert arrives for a bed, raise bed risk to severity

### UX Requirements
- New alert triggers:
  - highlight bed card
  - add badge count
  - optional sound/vibration toggle (future)

---

## 4) Agent: Acknowledge (ACK) Agent
### Responsibility
- Send `ack` message to server
- Optimistically update UI, then reconcile with server response if any

### Inputs
- user action "ACK"
- event_id + bed_id

### Outputs
- WS outgoing message `ack`
- UI: mark alert as acked (pending->acked)
- show toast "Acknowledged"

### Outgoing Payload (v0)
{ "type":"ack", "event_id":"EVT-0001", "by":"caregiver_1" }

### Retry/Resilience
- If WS disconnected: queue ack; send when reconnected
- If server rejects (future): revert UI and show error

---

## 5) Agent: Config/Settings Agent
### Responsibility
- Display threshold settings using schema
- Allow user to edit and save config
- v0: config can be stored server-side only (does not need to push to device)

### Inputs
- user input (form fields)
- config schema defaults

### Outputs
- WS outgoing `config` (optional now)
- local persistence for UI convenience (localStorage)

### Important
- Config is "schema only" initially: UI supports it even if backend ignores it.

---

## 6) Agent: UI State Composition Agent (Selector Layer)
### Responsibility
- Provide UI-ready models:
  - BedCardModel
  - AlertRowModel
  - PatientDetailModel

### Inputs
- store state from other agents

### Outputs
- computed view models with formatting:
  - labels, icons, colors
  - warning banners
  - empty states

---

## 7) Optional Agent: Audit/Analytics Agent (future)
### Responsibility
- Track user interactions:
  - ack events
  - time-to-ack
  - settings changes
- Log to analytics (posthog, firebase, etc.)

Non-goal for v0: do not block shipping.

---

## 8) Message Types Supported (v0)
Incoming:
- telemetry
- alert
(optional later): alert_update, snapshot, config_current

Outgoing:
- ack
- config (optional)

---

## 9) Store Shape (suggested)
connection: { status, lastConnectedAt, lastMessageAt, error }
beds: {
  byId: {
    [bed_id]: {
      bed_id,
      label,
      patientName,
      online,
      last_seen_ts,
      latestTelemetry,
      risk,
      confidenceTag
    }
  },
  order: [bed_id...]
}
alerts: {
  list: [alert...],
  byId: { [event_id]: alert },
  byBed: { [bed_id]: [event_id...] }
}
config: { byBed: { [bed_id]: config } }

---

## 10) Definition of Done (UI v0)
- WS connects and reconnects
- Telemetry updates bed cards live
- Alert arrives, shows in inbox and elevates bed risk
- ACK works (optimistic is ok)
- Offline state visible and overrides values
