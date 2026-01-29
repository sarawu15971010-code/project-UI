# Bedridden Patient Monitoring UI

A real-time dashboard for monitoring bedridden patients using WebSocket data from mmWave and thermal sensors.

## Prerequisites

This project requires **Node.js** to run the mock server and the development server.

1.  **Download Node.js**: Go to [nodejs.org](https://nodejs.org/) and download the "LTS" (Long Term Support) version for Windows.
2.  **Install**: Run the installer and accept the defaults.
3.  **Verify**: Open a new terminal (close the current one first) and run:
    ```powershell
    node -v
    npm -v
    ```
    If these commands return a version number, you are ready to proceed.

## Installation

Once Node.js is installed, open your terminal in the project folder and run:

```bash
npm install
```

## Usage

You need to run two separate commands in parallel (use two terminal tabs).

### 1. Start the Mock Server
This simulates the hardware sensors sending data.

```bash
npm run server
```
*You should see output indicating the WebSocket server is running on port 8080.*

### 2. Start the Frontend
This opens the user interface in your browser.

```bash
npm start
```

## Project Structure

- `js/`: Application logic (Dashboard, PatientDetail, etc.)
- `css/`: Styling using a custom design system.
- `mock-server.js`: Simulates WebSocket events for development.
- `blueprint.md`: Detailed specifications of the project.
