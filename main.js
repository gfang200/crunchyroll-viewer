const { app, BrowserWindow, session } = require('electron');
const path = require('path');
const express = require('express');
const cors = require('cors');

// Enable hot reload in development
if (process.env.NODE_ENV === 'development') {
  require('electron-reload')(__dirname, {
    electron: path.join(__dirname, 'node_modules', '.bin', 'electron'),
    hardResetMethod: 'exit'
  });
}

// Enable persistent storage
app.commandLine.appendSwitch('enable-features', 'PersistentStorageAPI');

let mainWindow;
let apiServer;

// Create Express API server
function createAPIServer() {
  const apiApp = express();
  apiApp.use(cors());
  apiApp.use(express.json());

  // GET /html - Get full page HTML
  apiApp.get('/html', async (req, res) => {
    try {
      if (!mainWindow) {
        return res.status(503).json({ error: 'Browser window not ready' });
      }

      const html = await mainWindow.webContents.executeJavaScript('document.documentElement.outerHTML');
      res.json({ html, length: html.length });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // GET /html/selector?q=<selector> - Get specific element by CSS selector
  apiApp.get('/html/selector', async (req, res) => {
    try {
      if (!mainWindow) {
        return res.status(503).json({ error: 'Browser window not ready' });
      }

      const selector = req.query.q;
      if (!selector) {
        return res.status(400).json({ error: 'Missing query parameter: q' });
      }

      const html = await mainWindow.webContents.executeJavaScript(`
        (function() {
          const element = document.querySelector('${selector}');
          return element ? element.outerHTML : null;
        })()
      `);

      if (html === null) {
        return res.status(404).json({ error: 'Element not found', selector });
      }

      res.json({ html, selector, length: html.length });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // GET /metadata - Get page metadata
  apiApp.get('/metadata', async (req, res) => {
    try {
      if (!mainWindow) {
        return res.status(503).json({ error: 'Browser window not ready' });
      }

      const metadata = await mainWindow.webContents.executeJavaScript(`
        (function() {
          return {
            title: document.title,
            url: window.location.href,
            readyState: document.readyState
          };
        })()
      `);

      res.json(metadata);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // GET /status - Check if server is ready
  apiApp.get('/status', (req, res) => {
    res.json({
      status: 'running',
      windowReady: !!mainWindow,
      timestamp: new Date().toISOString()
    });
  });

  const PORT = process.env.PORT || 5678;
  apiServer = apiApp.listen(PORT, () => {
    console.log(`\n✅ API Server running on http://localhost:${PORT}`);
    console.log(`\nAvailable endpoints:`);
    console.log(`  GET http://localhost:${PORT}/html - Get full page HTML`);
    console.log(`  GET http://localhost:${PORT}/html/selector?q=<selector> - Query specific element`);
    console.log(`  GET http://localhost:${PORT}/metadata - Get page metadata`);
    console.log(`  GET http://localhost:${PORT}/status - Check server status\n`);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      partition: 'persist:crunchyroll',
      webSecurity: true
    }
  });

  // Configure session to persist cookies and storage
  const ses = session.fromPartition('persist:crunchyroll');

  // Set user agent to avoid detection issues
  ses.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

  // Load Crunchyroll
  mainWindow.loadURL('https://www.crunchyroll.com');

  // Open DevTools to see console
  mainWindow.webContents.openDevTools();

  mainWindow.on('closed', function () {
    mainWindow = null;
  });

  // Handle navigation events
  mainWindow.webContents.on('did-finish-load', () => {
    console.log('✅ Page loaded successfully');

    // Inject CSS to shift entire viewport up and create hover trigger
    mainWindow.webContents.insertCSS(`
      /* Hide the header by shifting entire body up */
      html, body {
        margin-top: -30px !important;
        transition: margin-top 0.3s ease-in-out !important;
      }

      /* When hovering at top, shift back down to show header */
      html.show-header, html.show-header body {
        margin-top: 0px !important;
      }

      /* Create a hover trigger area at the very top */
      #header-hover-trigger {
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        width: 100% !important;
        height: 60px !important;
        z-index: 999999 !important;
        pointer-events: all !important;
        background: transparent !important;
      }

      /* When header is shown, let clicks pass through the trigger */
      html.show-header #header-hover-trigger {
        pointer-events: none !important;
      }
    `);

    mainWindow.webContents.executeJavaScript(`
      (function() {
        // Create hover trigger area
        const trigger = document.createElement('div');
        trigger.id = 'header-hover-trigger';
        document.body.appendChild(trigger);

        let hideTimeout;

        // Show header by adding class to html element
        const showHeader = () => {
          clearTimeout(hideTimeout);
          document.documentElement.classList.add('show-header');
          console.log('📍 Header shown (margin-top: 0)');
        };

        // Hide header by removing class from html element
        const hideHeader = () => {
          hideTimeout = setTimeout(() => {
            document.documentElement.classList.remove('show-header');
            console.log('🔼 Header hidden (margin-top: -30px)');
          }, 300);
        };

        // Add event listeners to trigger area
        trigger.addEventListener('mouseenter', showHeader);
        trigger.addEventListener('mouseleave', hideHeader);

        // Also listen to the actual header element
        const header = document.querySelector('header.erc-large-header');
        if (header) {
          header.addEventListener('mouseenter', showHeader);
          header.addEventListener('mouseleave', hideHeader);
          console.log('✅ Header listeners attached');
        }

        console.log('✅ Header auto-hide initialized (viewport shift method)');
      })();
    `);
  });

  // Handle new window requests (e.g., external links)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    // For Crunchyroll domains, navigate in the same window
    if (url.startsWith('https://www.crunchyroll.com') ||
        url.startsWith('https://beta.crunchyroll.com') ||
        url.startsWith('https://static.crunchyroll.com')) {
      mainWindow.loadURL(url);
      return { action: 'deny' };
    }
    // Open external links in default browser
    require('electron').shell.openExternal(url);
    return { action: 'deny' };
  });
}

// This method will be called when Electron has finished initialization
app.whenReady().then(() => {
  createWindow();
  createAPIServer();

  app.on('activate', function () {
    // On macOS it's common to re-create a window when dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// Quit when all windows are closed
app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// Handle app quit - cleanup
app.on('before-quit', () => {
  console.log('Saving session data...');
  if (apiServer) {
    apiServer.close();
  }
});
