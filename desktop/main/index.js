const { app, BrowserWindow, ipcMain, globalShortcut, screen, dialog, session, shell, Tray, Menu, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const https = require('https');
const http = require('http');
const isDev = require('electron-is-dev');
const { autoUpdater } = require('electron-updater');

// Configuration
const WEB_URL = isDev ? 'http://localhost:3000' : 'https://lms.example.com';
let mainWindow = null;
let kioskMode = false;
let examSession = null;

// Create main window
function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 768,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, '../preload/preload.js'),
      webSecurity: true,
      enableRemoteModule: false,
    },
    icon: path.join(__dirname, '../assets/icon.png'),
    show: false,
    title: 'LMS - Learning Management System',
  });

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Load the web application
  mainWindow.loadURL(WEB_URL);

  // Open DevTools in development
  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  let tray = null;
  let isQuitting = false;

  function createTray() {
    tray = new Tray(path.join(__dirname, '../assets/icon.png'));
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Göster', click: () => mainWindow.show() },
      {
        label: 'Çıkış', click: () => {
          isQuitting = true;
          app.quit();
        }
      }
    ]);
    tray.setToolTip('LMS Desktop');
    tray.setContextMenu(contextMenu);

    tray.on('double-click', () => {
      mainWindow.show();
    });
  }

  // Handle window close
  mainWindow.on('close', (e) => {
    if (kioskMode) {
      e.preventDefault();
      dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: 'Exam in Progress',
        message: 'You cannot close the window while an exam is in progress.',
        buttons: ['OK'],
      });
      return;
    }

    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
      return; // Prevent window destruction
    }
  });

  // Download Manager
  mainWindow.webContents.session.on('will-download', (event, item, webContents) => {
    item.on('updated', (event, state) => {
      if (state === 'progressing') {
        if (mainWindow) {
          mainWindow.setProgressBar(item.getReceivedBytes() / item.getTotalBytes());
        }
      }
    });

    item.once('done', (event, state) => {
      if (mainWindow) {
        mainWindow.setProgressBar(-1); // Clear progress
      }
      if (state === 'completed') {
        const notification = new Notification({
          title: 'İndirme Tamamlandı',
          body: `${item.getFilename()} başarıyla indirildi.`
        });
        notification.show();
      }
    });
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  createTray();

  // Disable navigation to external URLs
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(WEB_URL) && !url.startsWith('http://localhost')) {
      event.preventDefault();
    }
  });

  // Block new window creation
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(WEB_URL) || url.startsWith('http://localhost')) {
      return { action: 'allow' };
    }
    return { action: 'deny' };
  });
}

// Enable Kiosk Mode for Safe Exam Browser
function enableKioskMode() {
  if (!mainWindow) return;

  kioskMode = true;

  // Enter fullscreen
  mainWindow.setFullScreen(true);
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true);

  // Disable menu
  mainWindow.setMenu(null);
  mainWindow.setMenuBarVisibility(false);

  // Prevent window resize
  mainWindow.setResizable(false);
  mainWindow.setMinimizable(false);
  mainWindow.setMaximizable(false);
  mainWindow.setClosable(false);

  // Register keyboard shortcuts to block
  registerKioskShortcuts();

  // Disable context menu
  mainWindow.webContents.on('context-menu', (e) => {
    e.preventDefault();
  });

  // Inject CSS to disable selection and copying
  mainWindow.webContents.insertCSS(`
    * {
      user-select: none !important;
      -webkit-user-select: none !important;
    }
    input, textarea {
      user-select: text !important;
      -webkit-user-select: text !important;
    }
  `);

  console.log('Kiosk mode enabled');
}

// Disable Kiosk Mode
function disableKioskMode(password) {
  // Simple password protection (in production, use more secure method)
  const KIOSK_PASSWORD = process.env.KIOSK_PASSWORD || 'lms_exit_2024';

  if (password !== KIOSK_PASSWORD) {
    return false;
  }

  kioskMode = false;

  // Exit fullscreen
  mainWindow.setFullScreen(false);
  mainWindow.setAlwaysOnTop(false);
  mainWindow.setVisibleOnAllWorkspaces(false);

  // Enable window controls
  mainWindow.setResizable(true);
  mainWindow.setMinimizable(true);
  mainWindow.setMaximizable(true);
  mainWindow.setClosable(true);

  // Unregister shortcuts
  globalShortcut.unregisterAll();

  console.log('Kiosk mode disabled');
  return true;
}

// Register keyboard shortcuts to block in kiosk mode
function registerKioskShortcuts() {
  const blockedShortcuts = [
    'Alt+Tab',
    'Alt+F4',
    'CommandOrControl+Tab',
    'CommandOrControl+W',
    'CommandOrControl+Q',
    'CommandOrControl+N',
    'CommandOrControl+Shift+N',
    'CommandOrControl+T',
    'CommandOrControl+Shift+T',
    'F11',
    'Escape',
    'Alt+Escape',
    'CommandOrControl+Escape',
    'Super', // Windows key
    'Meta', // Mac command key alone
    'PrintScreen',
    'CommandOrControl+P', // Print
    'CommandOrControl+Shift+I', // DevTools
    'F12', // DevTools
    'CommandOrControl+Shift+J', // DevTools
    'CommandOrControl+U', // View source
    'CommandOrControl+S', // Save page
    'CommandOrControl+C', // Copy
    'CommandOrControl+V', // Paste (in some contexts)
  ];

  blockedShortcuts.forEach((shortcut) => {
    try {
      globalShortcut.register(shortcut, () => {
        console.log(`Blocked shortcut: ${shortcut}`);
      });
    } catch (err) {
      // Some shortcuts may not be registerable
    }
  });
}

// Start exam session with proctoring
function startExamSession(examId, settings) {
  examSession = {
    examId,
    settings,
    startTime: new Date(),
    violations: [],
    screenshots: [],
  };

  // Enable kiosk mode if required
  if (settings.requireKiosk) {
    enableKioskMode();
  }

  // Start proctoring if enabled
  if (settings.enableProctoring) {
    startProctoring(settings.proctoringSettings);
  }

  // Notify renderer
  mainWindow.webContents.send('exam-session-started', {
    examId,
    startTime: examSession.startTime,
  });

  return examSession;
}

// End exam session
function endExamSession() {
  if (!examSession) return;

  const sessionData = { ...examSession, endTime: new Date() };

  // Disable kiosk mode
  if (kioskMode) {
    disableKioskMode(process.env.KIOSK_PASSWORD || 'lms_exit_2024');
  }

  // Stop proctoring
  stopProctoring();

  examSession = null;

  return sessionData;
}

// Proctoring functionality
let proctoringInterval = null;

function startProctoring(settings) {
  if (!settings) return;

  const interval = (settings.snapshotInterval || 30) * 1000;

  proctoringInterval = setInterval(async () => {
    if (!examSession) return;

    // Request screenshot from renderer
    mainWindow.webContents.send('request-proctoring-snapshot');
  }, interval);

  // Monitor for tab switches
  mainWindow.on('blur', () => {
    if (examSession && examSession.settings.enableProctoring) {
      recordViolation('window_blur', 'Window lost focus');
    }
  });

  // Monitor for visibility changes
  mainWindow.webContents.on('visibility-state-changed', (event, visibilityState) => {
    if (examSession && visibilityState === 'hidden') {
      recordViolation('visibility_hidden', 'Window visibility changed to hidden');
    }
  });
}

function stopProctoring() {
  if (proctoringInterval) {
    clearInterval(proctoringInterval);
    proctoringInterval = null;
  }
}

function recordViolation(type, description) {
  if (!examSession) return;

  const violation = {
    type,
    description,
    timestamp: new Date(),
  };

  examSession.violations.push(violation);

  // Notify renderer
  mainWindow.webContents.send('proctoring-violation', violation);

  console.log(`Violation recorded: ${type} - ${description}`);
}

function saveProctoringSnapshot(imageData) {
  if (!examSession) return;

  examSession.screenshots.push({
    timestamp: new Date(),
    imageData,
  });
}

// IPC handlers
ipcMain.handle('enable-kiosk', () => {
  enableKioskMode();
  return { success: true };
});

ipcMain.handle('disable-kiosk', (event, password) => {
  const success = disableKioskMode(password);
  return { success };
});

ipcMain.handle('is-kiosk-mode', () => {
  return kioskMode;
});

ipcMain.handle('start-exam-session', (event, examId, settings) => {
  return startExamSession(examId, settings);
});

ipcMain.handle('end-exam-session', () => {
  return endExamSession();
});

ipcMain.handle('get-exam-session', () => {
  return examSession;
});

ipcMain.handle('save-proctoring-snapshot', (event, imageData) => {
  saveProctoringSnapshot(imageData);
  return { success: true };
});

ipcMain.handle('get-app-info', () => {
  return {
    version: app.getVersion(),
    platform: process.platform,
    isDev,
  };
});

ipcMain.handle('show-exit-dialog', async () => {
  if (kioskMode) {
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'question',
      title: 'Exit Exam',
      message: 'Enter the exit password to leave the exam:',
      buttons: ['Cancel', 'Exit'],
      defaultId: 0,
      cancelId: 0,
    });

    return result.response === 1;
  }
  return true;
});

// ==================== SEB INTEGRATION ====================

// Launch Safe Exam Browser with exam config
async function launchSEB(examId, authToken) {
  try {
    const apiURL = isDev ? 'http://localhost:5000' : 'https://api.lms.example.com';

    // Fetch SEB config from API
    const configData = await fetchSEBConfig(apiURL, examId, authToken);

    if (!configData || !configData.config) {
      throw new Error('Failed to fetch SEB configuration');
    }

    // Generate plist XML from config
    const sebXML = generateSEBPlist(configData.config);

    // Save to temp file
    const tempDir = os.tmpdir();
    const sebFilePath = path.join(tempDir, `exam_${examId}.seb`);
    fs.writeFileSync(sebFilePath, sebXML, 'utf8');

    console.log(`[SEB] Config saved to: ${sebFilePath}`);

    // Open with SEB
    const result = await shell.openPath(sebFilePath);

    if (result) {
      console.error(`[SEB] Failed to open: ${result}`);
      return { success: false, error: result };
    }

    console.log('[SEB] Launched successfully');
    return { success: true, path: sebFilePath };
  } catch (error) {
    console.error('[SEB] Launch error:', error);
    return { success: false, error: error.message };
  }
}

// Fetch SEB config from API
function fetchSEBConfig(apiURL, examId, authToken) {
  return new Promise((resolve, reject) => {
    const url = `${apiURL}/api/exams/${examId}/seb-config`;
    const httpModule = url.startsWith('https') ? https : http;

    const options = {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      }
    };

    httpModule.get(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error('Invalid JSON response'));
        }
      });
    }).on('error', reject);
  });
}

// Generate SEB plist XML from config object
function generateSEBPlist(config) {
  const toPlistValue = (value, indent = '') => {
    if (value === null || value === undefined) {
      return `${indent}<string></string>`;
    }
    if (typeof value === 'boolean') {
      return value ? `${indent}<true/>` : `${indent}<false/>`;
    }
    if (typeof value === 'number') {
      if (Number.isInteger(value)) {
        return `${indent}<integer>${value}</integer>`;
      }
      return `${indent}<real>${value}</real>`;
    }
    if (typeof value === 'string') {
      const escaped = value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      return `${indent}<string>${escaped}</string>`;
    }
    if (Array.isArray(value)) {
      if (value.length === 0) {
        return `${indent}<array/>`;
      }
      const items = value.map(item => toPlistValue(item, indent + '\t')).join('\n');
      return `${indent}<array>\n${items}\n${indent}</array>`;
    }
    if (typeof value === 'object') {
      const entries = Object.entries(value);
      if (entries.length === 0) {
        return `${indent}<dict/>`;
      }
      const items = entries.map(([key, val]) =>
        `${indent}\t<key>${key}</key>\n${toPlistValue(val, indent + '\t')}`
      ).join('\n');
      return `${indent}<dict>\n${items}\n${indent}</dict>`;
    }
    return `${indent}<string>${String(value)}</string>`;
  };

  const dictContent = Object.entries(config).map(([key, value]) =>
    `\t<key>${key}</key>\n${toPlistValue(value, '\t')}`
  ).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${dictContent}
</dict>
</plist>`;
}

// IPC handler for launching SEB
ipcMain.handle('launch-seb', async (event, examId, authToken) => {
  return await launchSEB(examId, authToken);
});

// App lifecycle
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });

  // Check for updates
  if (!isDev) {
    autoUpdater.checkForUpdatesAndNotify();
  }

  autoUpdater.on('update-available', () => {
    console.log('Update available.');
  });

  autoUpdater.on('update-downloaded', () => {
    dialog.showMessageBox({
      type: 'info',
      title: 'Update Ready',
      message: 'A new version has been downloaded. Restart the application to apply the updates.',
      buttons: ['Restart', 'Later']
    }).then((result) => {
      if (result.response === 0) {
        autoUpdater.quitAndInstall();
      }
    });
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

// Security: Disable hardware acceleration for screenshots
app.disableHardwareAcceleration();

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// Handle certificate errors (development only)
if (isDev) {
  app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
    event.preventDefault();
    callback(true);
  });
}

module.exports = { mainWindow, enableKioskMode, disableKioskMode };
