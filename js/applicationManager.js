/**
 * MOSAIC Application Manager
 * Central registry and lifecycle supervisor for desktop applications.
 */

class ApplicationManager {
  constructor() {
    this.apps = new Map();
    this.listeners = new Map();
  }

  init() {
    this.registerBuiltInApps();
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    return () => this.off(event, callback);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
    }
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      for (const cb of this.listeners.get(event)) {
        try {
          cb(data);
        } catch (e) {
          console.error(`ApplicationManager error [${event}]:`, e);
        }
      }
    }
  }

  register(appDef) {
    this.apps.set(appDef.id, appDef);
  }

  getApp(appId) {
    return this.apps.get(appId) || null;
  }

  getAllApps() {
    return Array.from(this.apps.values());
  }

  launch(appId, launchArgs = {}) {
    const appDef = this.getApp(appId);
    if (!appDef) {
      console.error(`Cannot launch unknown application: ${appId}`);
      window.desktop?.showToast('Error', `Application "${appId}" not found`, 'error');
      return null;
    }

    // Check if singleton and already running
    if (appDef.singleton) {
      const existingWins = window.windowManager.getWindowsByAppId(appId);
      if (existingWins.length > 0) {
        const win = existingWins[0];
        if (win.isMinimized) win.restore();
        win.focus();
        return win;
      }
    }

    // Create window
    const win = window.windowManager.createWindow({
      appId: appDef.id,
      title: appDef.name,
      iconHtml: appDef.iconHtml,
      width: appDef.defaultSize?.width || 680,
      height: appDef.defaultSize?.height || 480,
      minWidth: appDef.minSize?.width || 340,
      minHeight: appDef.minSize?.height || 240
    });

    // Create app instance
    try {
      const instance = appDef.createInstance(win, launchArgs);
      win.appInstance = instance;
      instance.init();

      // Record recent app
      window.settings.addRecent(appDef.id);

      this.emit('app-launched', { appDef, window: win, args: launchArgs });
      return win;
    } catch (err) {
      console.error(`Failed to initialize application ${appId}:`, err);
      win.close();
      window.desktop?.showToast('Launch Failed', `Could not open ${appDef.name}: ${err.message}`, 'error');
      return null;
    }
  }

  registerBuiltInApps() {
    // 1. File Manager
    this.register({
      id: 'fileManager',
      name: 'File Manager',
      category: 'System',
      description: 'Explore and manage files and directories',
      singleton: false,
      defaultSize: { width: 780, height: 500 },
      minSize: { width: 500, height: 350 },
      iconHtml: `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M2 6a2 2 0 012-2h4.5a2 2 0 011.6.8L12 7h8a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" fill="#f59e0b"/></svg>`,
      createInstance: (win, args) => new window.FileManagerApp(win, args)
    });

    // 2. Text Editor
    this.register({
      id: 'textEditor',
      name: 'Text Editor',
      category: 'Accessories',
      description: 'Multi-tab text, code, and markdown editor',
      singleton: false,
      defaultSize: { width: 720, height: 480 },
      minSize: { width: 440, height: 300 },
      iconHtml: `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 3h16a2 2 0 012 2v14a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2z" fill="#3b82f6"/><path d="M7 7h10M7 11h10M7 15h6" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/></svg>`,
      createInstance: (win, args) => new window.TextEditorApp(win, args)
    });

    // 3. Terminal
    this.register({
      id: 'terminal',
      name: 'Terminal',
      category: 'System',
      description: 'Command line shell for MOSAIC VFS',
      singleton: false,
      defaultSize: { width: 660, height: 420 },
      minSize: { width: 400, height: 260 },
      iconHtml: `<svg viewBox="0 0 24 24" width="22" height="22"><rect width="24" height="24" rx="5" fill="#1e222b"/><path d="M6 8l5 4-5 4M12 16h6" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      createInstance: (win, args) => new window.TerminalApp(win, args)
    });

    // 4. Calculator
    this.register({
      id: 'calculator',
      name: 'Calculator',
      category: 'Accessories',
      description: 'Desktop calculator with history',
      singleton: false,
      defaultSize: { width: 340, height: 460 },
      minSize: { width: 300, height: 400 },
      iconHtml: `<svg viewBox="0 0 24 24" width="22" height="22"><rect width="24" height="24" rx="5" fill="#3b82f6"/><rect x="5" y="4" width="14" height="5" rx="1" fill="#1e293b"/><circle cx="7" cy="13" r="1.5" fill="#ffffff"/><circle cx="12" cy="13" r="1.5" fill="#ffffff"/><circle cx="17" cy="13" r="1.5" fill="#ffffff"/><circle cx="7" cy="18" r="1.5" fill="#ffffff"/><circle cx="12" cy="18" r="1.5" fill="#ffffff"/><circle cx="17" cy="18" r="1.5" fill="#ffffff"/></svg>`,
      createInstance: (win, args) => new window.CalculatorApp(win, args)
    });

    // 5. Settings
    this.register({
      id: 'settings',
      name: 'Settings',
      category: 'System',
      description: 'Configure theme, wallpaper, and display',
      singleton: true,
      defaultSize: { width: 700, height: 480 },
      minSize: { width: 520, height: 380 },
      iconHtml: `<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="3" fill="#94a3b8"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" fill="none" stroke="#94a3b8" stroke-width="1.8"/></svg>`,
      createInstance: (win, args) => new window.SettingsApp(win, args)
    });
  }
}

// Global singleton instance
window.appManager = new ApplicationManager();
