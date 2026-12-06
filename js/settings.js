/**
 * MOSAIC System Settings & Configuration Manager
 * Handles user preferences, theming, wallpapers, pinned apps, and persistence.
 */

class SettingsManager {
  constructor() {
    this.storageKey = 'MOSAIC_SYSTEM_SETTINGS';
    this.defaults = {
      theme: 'dark',
      wallpaper: 'charcoal-mesh',
      customWallpaper: null,
      taskbarPosition: 'bottom',
      showDesktopIcons: true,
      snapIcons: true,
      interfaceScale: 1.0,
      volume: 75,
      pinnedApps: ['fileManager', 'textEditor', 'terminal', 'calculator', 'settings'],
      desktopIconPositions: {},
      recentApps: []
    };

    this.settings = this._loadSettings();
    this.listeners = new Map();
  }

  _loadSettings() {
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (saved) {
        return Object.assign({}, this.defaults, JSON.parse(saved));
      }
    } catch (e) {
      console.warn('Could not read settings from localStorage, using defaults:', e);
    }
    return Object.assign({}, this.defaults);
  }

  _saveSettings() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.settings));
    } catch (e) {
      console.warn('Could not save settings to localStorage:', e);
    }
  }

  get(key) {
    return this.settings[key] !== undefined ? this.settings[key] : this.defaults[key];
  }

  set(key, value) {
    this.settings[key] = value;
    this._saveSettings();
    this.applySetting(key, value);
    this.emit('change', { key, value });
  }

  update(patch) {
    for (const [k, v] of Object.entries(patch)) {
      this.settings[k] = v;
      this.applySetting(k, v);
    }
    this._saveSettings();
    this.emit('change-multiple', patch);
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
          console.error(`Error in Settings listener for ${event}:`, e);
        }
      }
    }
  }

  // --- Apply Settings to DOM ---
  applySetting(key, value) {
    const root = document.documentElement;
    const desktop = document.getElementById('mosaic-desktop');

    switch (key) {
      case 'theme':
        root.setAttribute('data-theme', value);
        break;

      case 'interfaceScale':
        root.style.setProperty('--ui-scale', value);
        break;

      case 'taskbarPosition':
        if (desktop) {
          desktop.setAttribute('data-taskbar-pos', value);
        }
        break;

      case 'wallpaper':
      case 'customWallpaper':
        this.applyWallpaper();
        break;

      case 'showDesktopIcons':
        const container = document.getElementById('desktop-icons-container');
        if (container) {
          container.style.display = value ? 'grid' : 'none';
        }
        break;
    }
  }

  applyWallpaper() {
    const desktop = document.getElementById('mosaic-desktop');
    if (!desktop) return;

    const wallpaper = this.get('wallpaper');
    const custom = this.get('customWallpaper');

    desktop.removeAttribute('data-wallpaper');
    desktop.style.backgroundImage = '';

    if (custom) {
      desktop.style.backgroundImage = `url(${custom})`;
      desktop.style.backgroundSize = 'cover';
      desktop.style.backgroundPosition = 'center';
      desktop.setAttribute('data-wallpaper', 'custom');
    } else {
      desktop.setAttribute('data-wallpaper', wallpaper);
    }
  }

  applyAll() {
    this.applySetting('theme', this.get('theme'));
    this.applySetting('interfaceScale', this.get('interfaceScale'));
    this.applySetting('taskbarPosition', this.get('taskbarPosition'));
    this.applySetting('showDesktopIcons', this.get('showDesktopIcons'));
    this.applyWallpaper();
  }

  // --- App Pinning & Recents ---
  isPinned(appId) {
    const pinned = this.get('pinnedApps') || [];
    return pinned.includes(appId);
  }

  togglePin(appId) {
    const pinned = [...(this.get('pinnedApps') || [])];
    const index = pinned.indexOf(appId);
    if (index >= 0) {
      pinned.splice(index, 1);
    } else {
      pinned.push(appId);
    }
    this.set('pinnedApps', pinned);
  }

  addRecent(appId) {
    let recents = [...(this.get('recentApps') || [])];
    recents = recents.filter(id => id !== appId);
    recents.unshift(appId);
    if (recents.length > 6) recents.pop();
    this.set('recentApps', recents);
  }

  // --- Desktop Icon Positions ---
  setIconPosition(nodeId, x, y) {
    const positions = Object.assign({}, this.get('desktopIconPositions'));
    positions[nodeId] = { x, y };
    this.set('desktopIconPositions', positions);
  }

  getIconPosition(nodeId) {
    const positions = this.get('desktopIconPositions') || {};
    return positions[nodeId] || null;
  }

  reset() {
    this.settings = Object.assign({}, this.defaults);
    this._saveSettings();
    this.applyAll();
    this.emit('reset', this.settings);
  }
}

// Global singleton instance
window.settings = new SettingsManager();
