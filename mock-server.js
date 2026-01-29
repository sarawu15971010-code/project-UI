/**
 * Mock WebSocket Server
 * Simulates backend for development and testing
 * 
 * Usage: node mock-server.js
 * 
 * Requirements: npm install ws
 */

const WebSocket = require('ws');

const PORT = 8080;

// Sample bed data
const beds = [
    { bed_id: 'BED-01', device_id: 'DEV-S2-001', patientName: 'สมชาย ใจดี', label: 'เตียง 1' },
    { bed_id: 'BED-02', device_id: 'DEV-S2-002', patientName: 'มาลี สุขสันต์', label: 'เตียง 2' },
    { bed_id: 'BED-03', device_id: 'DEV-S2-003', patientName: 'วิชัย พากเพียร', label: 'เตียง 3' },
    { bed_id: 'BED-04', device_id: 'DEV-S2-004', patientName: 'สมหญิง รักษา', label: 'เตียง 4' }
];

// Alert codes
const alertCodes = [
    { code: 'RR_LOW', title: 'อัตราการหายใจต่ำ', severity: 'critical' },
    { code: 'TEMP_HIGH', title: 'อุณหภูมิสูง (คัดกรอง)', severity: 'warning' },
    { code: 'IMMOBILE_45M', title: 'ไม่เคลื่อนไหวเกิน 45 นาที', severity: 'critical' },
    { code: 'ARRHYTHMIA_SUSPECT', title: 'ชีพจรผิดปกติ (เฝ้าระวัง)', severity: 'warning' }
];

let alertCounter = 0;

// Create WebSocket server
const wss = new WebSocket.Server({ port: PORT });

console.log(`🚀 Mock WebSocket Server running on ws://localhost:${PORT}`);
console.log('📡 Sending telemetry every 2 seconds...');
console.log('⚠️  Random alerts every 15-30 seconds...');
console.log('');

// Handle connections
wss.on('connection', (ws) => {
    console.log('✅ Client connected');

    // Send initial snapshot (all beds)
    const snapshot = {
        type: 'snapshot',
        beds: beds.map(bed => generateTelemetry(bed))
    };
    ws.send(JSON.stringify(snapshot));
    console.log('📦 Sent initial snapshot');

    // Handle incoming messages
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            console.log('📨 Received:', data.type, data);

            // Handle ACK
            if (data.type === 'ack') {
                console.log(`✓ ACK received for ${data.event_id} by ${data.by}`);
            }

            // Handle config
            if (data.type === 'config') {
                console.log(`⚙️ Config received for ${data.bed_id}`);
            }
        } catch (error) {
            console.error('Failed to parse message:', error);
        }
    });

    ws.on('close', () => {
        console.log('❌ Client disconnected');
    });
});

// Generate telemetry data for a bed
function generateTelemetry(bed) {
    const now = Math.floor(Date.now() / 1000);

    // Randomize values with some variation
    const presence = Math.random() > 0.1; // 90% chance present
    const motion = presence ? Math.floor(Math.random() * 100) : 0;
    const rr = presence ? 10 + Math.random() * 10 : 0; // 10-20 bpm
    const hr = presence ? 60 + Math.random() * 40 : 0; // 60-100 bpm
    const temp = presence ? 36 + Math.random() * 2 : 0; // 36-38°C
    const signal_q = 40 + Math.random() * 60; // 40-100%

    return {
        type: 'telemetry',
        device_id: bed.device_id,
        bed_id: bed.bed_id,
        ts: now,
        presence,
        motion: Math.round(motion),
        rr: Math.round(rr * 10) / 10,
        hr: Math.round(hr),
        temp_est: Math.round(temp * 10) / 10,
        signal_q: Math.round(signal_q),
        config_hint: {
            patient_group: 'elderly',
            patient_name: bed.patientName
        }
    };
}

// Generate a random alert
function generateAlert() {
    const bed = beds[Math.floor(Math.random() * beds.length)];
    const alertType = alertCodes[Math.floor(Math.random() * alertCodes.length)];
    const now = Math.floor(Date.now() / 1000);

    alertCounter++;

    return {
        type: 'alert',
        event_id: `EVT-${String(alertCounter).padStart(4, '0')}`,
        bed_id: bed.bed_id,
        ts: now,
        severity: alertType.severity,
        code: alertType.code,
        title: alertType.title,
        detail: {
            rr: Math.round((5 + Math.random() * 5) * 10) / 10,
            hr: Math.round(50 + Math.random() * 30),
            temp_est: Math.round((37 + Math.random() * 2) * 10) / 10,
            motion: Math.round(Math.random() * 20),
            signal_q: Math.round(50 + Math.random() * 50),
            threshold: alertType.code === 'RR_LOW' ? 8 : 38,
            window_sec: 60
        },
        ack: {
            status: 'new',
            by: null,
            at: null
        }
    };
}

// Broadcast to all connected clients
function broadcast(data) {
    const message = JSON.stringify(data);
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}

// Send telemetry updates every 2 seconds
setInterval(() => {
    beds.forEach(bed => {
        const telemetry = generateTelemetry(bed);
        broadcast(telemetry);
    });
}, 2000);

// Send random alerts every 15-30 seconds
function scheduleNextAlert() {
    const delay = 15000 + Math.random() * 15000; // 15-30 seconds
    setTimeout(() => {
        const alert = generateAlert();
        broadcast(alert);
        console.log(`🚨 Alert sent: ${alert.code} for ${alert.bed_id}`);
        scheduleNextAlert();
    }, delay);
}
scheduleNextAlert();

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n👋 Shutting down server...');
    wss.close(() => {
        process.exit(0);
    });
});
