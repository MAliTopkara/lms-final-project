const { contextBridge, ipcRenderer } = require('electron');

// Simple browser key generation (no crypto needed)
const browserKey = 'desktop-app-' + Date.now().toString(36) + Math.random().toString(36).substr(2);

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Kiosk mode controls
  enableKiosk: () => ipcRenderer.invoke('enable-kiosk'),
  disableKiosk: (password) => ipcRenderer.invoke('disable-kiosk', password),
  isKioskMode: () => ipcRenderer.invoke('is-kiosk-mode'),

  // Exam session
  startExamSession: (examId, settings) =>
    ipcRenderer.invoke('start-exam-session', examId, settings),
  endExamSession: () => ipcRenderer.invoke('end-exam-session'),
  getExamSession: () => ipcRenderer.invoke('get-exam-session'),

  // Proctoring
  saveProctoringSnapshot: (imageData) =>
    ipcRenderer.invoke('save-proctoring-snapshot', imageData),
  onRequestSnapshot: (callback) =>
    ipcRenderer.on('request-proctoring-snapshot', callback),
  onViolation: (callback) =>
    ipcRenderer.on('proctoring-violation', (event, violation) => callback(violation)),
  onExamSessionStarted: (callback) =>
    ipcRenderer.on('exam-session-started', (event, data) => callback(data)),

  // App info
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),
  showExitDialog: () => ipcRenderer.invoke('show-exit-dialog'),

  // Safe Exam Browser integration
  launchSEB: (examId, authToken) => ipcRenderer.invoke('launch-seb', examId, authToken),

  // Safe Exam Browser detection
  getSEBInfo: () => ({
    isSEB: true, // This is our Electron-based secure browser
    isDesktopApp: true, // Flag for desktop app
    browserKey: browserKey,
    version: '1.0.0',
    platform: process.platform,
  }),
});

// Disable certain browser features for security
window.addEventListener('DOMContentLoaded', () => {
  // Disable right-click context menu (can be overridden in exam mode)
  document.addEventListener('contextmenu', (e) => {
    if (window.electronAPI && window.electronAPI.isKioskMode && window.electronAPI.isKioskMode()) {
      e.preventDefault();
    }
  });

  // Disable keyboard shortcuts in exam mode
  document.addEventListener('keydown', async (e) => {
    const isKiosk = await window.electronAPI?.isKioskMode();
    if (!isKiosk) return;

    // Block common shortcuts
    if (
      (e.ctrlKey && ['c', 'v', 'x', 'a', 'p', 's', 'u'].includes(e.key.toLowerCase())) ||
      (e.altKey && e.key === 'Tab') ||
      e.key === 'F12' ||
      (e.ctrlKey && e.shiftKey && ['i', 'j'].includes(e.key.toLowerCase()))
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  });

  // Disable text selection in exam mode (except in input fields)
  document.addEventListener('selectstart', async (e) => {
    const isKiosk = await window.electronAPI?.isKioskMode();
    if (!isKiosk) return;

    const target = e.target;
    if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
      e.preventDefault();
    }
  });

  // Disable drag and drop
  document.addEventListener('dragstart', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => e.preventDefault());
});

// Console warning
console.log('%cLMS Secure Browser', 'font-size: 24px; font-weight: bold; color: #3B82F6;');
console.log(
  '%cThis browser is designed for secure exam taking. Do not attempt to bypass security measures.',
  'font-size: 12px; color: #666;'
);
