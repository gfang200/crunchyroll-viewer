# Crunchyroll Electron App

An Electron application that wraps Crunchyroll with persistent login session support and HTTP API for querying page content.

## Features

- 🔐 **Persistent Login**: Your login session is saved between app restarts
- 🖥️ **Native App Experience**: Run Crunchyroll as a standalone desktop application
- 🍪 **Cookie Persistence**: All cookies and storage are preserved
- 🔒 **Secure**: Uses Electron's security best practices
- 🔥 **Hot Reload**: Automatic app restart on code changes (development mode)
- 🌐 **HTTP API**: Query page HTML via REST API endpoints

## Installation

Install dependencies:
```bash
npm install
```

## Usage

**Production mode** (no hot reload):
```bash
npm start
```

**Development mode** (with hot reload):
```bash
npm run dev
```

## HTTP API

When the app is running, an HTTP API server starts on `http://localhost:5678` that allows you to query the page content.

### Available Endpoints

#### `GET /status`
Check if the server is running and ready.

**Example:**
```bash
curl http://localhost:5678/status
```

**Response:**
```json
{
  "status": "running",
  "windowReady": true,
  "timestamp": "2025-10-18T19:45:00.000Z"
}
```

---

#### `GET /html`
Get the full page HTML.

**Example:**
```bash
curl http://localhost:5678/html
```

**Response:**
```json
{
  "html": "<!DOCTYPE html><html>...</html>",
  "length": 245678
}
```

---

#### `GET /html/selector?q=<CSS_SELECTOR>`
Query a specific element by CSS selector.

**Example:**
```bash
curl "http://localhost:5678/html/selector?q=header"
curl "http://localhost:5678/html/selector?q=.video-player"
curl "http://localhost:5678/html/selector?q=%23main-content"
```

**Response:**
```json
{
  "html": "<header>...</header>",
  "selector": "header",
  "length": 1234
}
```

---

#### `GET /metadata`
Get page metadata (title, URL, ready state).

**Example:**
```bash
curl http://localhost:5678/metadata
```

**Response:**
```json
{
  "title": "Crunchyroll",
  "url": "https://www.crunchyroll.com",
  "readyState": "complete"
}
```

---

## Example Usage for Agents

```bash
# Check if server is ready
curl http://localhost:5678/status

# Get full page HTML
curl http://localhost:5678/html | jq -r .html > page.html

# Query the header
curl "http://localhost:5678/html/selector?q=header" | jq -r .html

# Get page metadata
curl http://localhost:5678/metadata | jq
```

## Configuration

The API server runs on port `5678` by default. You can change this by setting the `PORT` environment variable:

```bash
PORT=8080 npm start
```

## How It Works

The app uses Electron's `partition: 'persist:crunchyroll'` feature to create a persistent session. This means:

- Your login credentials are saved locally
- Cookies and local storage persist between sessions
- Session data is stored in your system's application support directory

## Session Storage Location

- **macOS**: `~/Library/Application Support/crunchyroll-electron-app/`
- **Windows**: `%APPDATA%/crunchyroll-electron-app/`
- **Linux**: `~/.config/crunchyroll-electron-app/`

## Security Notes

- The app uses `contextIsolation: true` for security
- Node integration is disabled in the renderer process
- External links open in the default browser, not within the app
- API server has CORS enabled for easy agent access

## Troubleshooting

**Session not persisting:**
1. Try logging in again - the session should persist
2. Check if the session storage directory exists
3. Ensure you're not in private/incognito mode

**API not responding:**
1. Check that the app is running
2. Verify the port is not in use by another application
3. Check the console output for the API server URL

## License

MIT
