/**
 * MOSAIC Settings Application
 * System configuration interface for themes, wallpapers,
 * taskbar placement, scaling, desktop options, and VFS reset.
 */

class SettingsApp {
  constructor(windowInstance) {
    this.win = windowInstance;
    this.activeSection = 'appearance';
  }

  init() {
    this.win.setTitle('Settings');
    this.render();
    this.bindEvents();
  }

  destroy() {
    // cleanup
  }

  render() {
    const body = this.win.getBody();
    body.innerHTML = `
      <div class="settings-root">
        <!-- Sidebar Navigation -->
        <div class="settings-sidebar">
          <div class="settings-nav-item ${this.activeSection === 'appearance' ? 'active' : ''}" data-section="appearance">
            <span class="settings-nav-icon">🎨</span>
            <span>Appearance</span>
          </div>
          <div class="settings-nav-item ${this.activeSection === 'desktop' ? 'active' : ''}" data-section="desktop">
            <span class="settings-nav-icon">🖥️</span>
            <span>Desktop & Taskbar</span>
          </div>
          <div class="settings-nav-item ${this.activeSection === 'storage' ? 'active' : ''}" data-section="storage">
            <span class="settings-nav-icon">💾</span>
            <span>Storage & System</span>
          </div>
          <div class="settings-nav-item ${this.activeSection === 'about' ? 'active' : ''}" data-section="about">
            <span class="settings-nav-icon">ℹ️</span>
            <span>About MOSAIC</span>
          </div>
        </div>

        <!-- Settings Content Pane -->
        <div class="settings-content">
          ${this.renderSectionContent()}
        </div>
      </div>
    `;
  }

  renderSectionContent() {
    switch (this.activeSection) {
      case 'appearance':
        return this.renderAppearanceSection();
      case 'desktop':
        return this.renderDesktopSection();
      case 'storage':
        return this.renderStorageSection();
      case 'about':
        return this.renderAboutSection();
      default:
        return '';
    }
  }

  renderAppearanceSection() {
    const currentTheme = window.settings.get('theme');
    const currentWallpaper = window.settings.get('wallpaper');
    const currentScale = window.settings.get('interfaceScale');

    const wallpapers = [
      { id: 'charcoal-mesh', name: 'Charcoal Mesh', preview: 'radial-gradient(circle at 50% 50%, #20242e 0%, #111317 100%)' },
      { id: 'aurora', name: 'Nordic Aurora', preview: 'linear-gradient(135deg, #09203f 0%, #537895 100%)' },
      { id: 'sunset', name: 'Dusk Ember', preview: 'linear-gradient(135deg, #2b1055 0%, #7597de 100%)' },
      { id: 'deep-ocean', name: 'Deep Abyss', preview: 'linear-gradient(160deg, #0f172a 0%, #1e3a8a 100%)' },
      { id: 'cyber-grid', name: 'Minimal Charcoal', preview: '#17191e' }
    ];

    return `
      <div class="settings-panel">
        <h2 class="settings-header">Appearance</h2>
        <p class="settings-subheader">Customize themes, desktop wallpaper, and interface scale.</p>

        <!-- Theme Selection -->
        <div class="settings-group">
          <label class="settings-label">Color Theme</label>
          <div class="theme-picker">
            <div class="theme-option ${currentTheme === 'dark' ? 'selected' : ''}" data-theme="dark">
              <div class="theme-preview dark-theme-preview">
                <div class="tp-header"></div>
                <div class="tp-body"></div>
              </div>
              <span>Dark Theme</span>
            </div>
            <div class="theme-option ${currentTheme === 'light' ? 'selected' : ''}" data-theme="light">
              <div class="theme-preview light-theme-preview">
                <div class="tp-header"></div>
                <div class="tp-body"></div>
              </div>
              <span>Light Theme</span>
            </div>
          </div>
        </div>

        <!-- Wallpaper Selection -->
        <div class="settings-group">
          <label class="settings-label">Desktop Wallpaper</label>
          <div class="wallpaper-grid">
            ${wallpapers.map(wp => `
              <div class="wallpaper-card ${currentWallpaper === wp.id ? 'selected' : ''}" data-wallpaper="${wp.id}">
                <div class="wallpaper-thumb" style="background: ${wp.preview};"></div>
                <div class="wallpaper-name">${wp.name}</div>
              </div>
            `).join('')}
          </div>
          <div style="margin-top: 12px;">
            <label class="mosaic-btn btn-secondary" style="display:inline-flex; align-items:center; cursor:pointer; gap:6px;">
              <span>📁 Upload Custom Wallpaper</span>
              <input type="file" class="custom-wallpaper-input" accept="image/*" style="display:none;" />
            </label>
            ${window.settings.get('customWallpaper') ? '<button class="mosaic-btn btn-secondary remove-custom-wp" style="margin-left: 8px;">Reset to Default</button>' : ''}
          </div>
        </div>

        <!-- Interface Scale -->
        <div class="settings-group">
          <label class="settings-label">Display Scaling</label>
          <div class="scale-selector">
            <button class="mosaic-btn btn-secondary scale-btn ${currentScale == 0.85 ? 'active' : ''}" data-scale="0.85">85%</button>
            <button class="mosaic-btn btn-secondary scale-btn ${currentScale == 1.0 ? 'active' : ''}" data-scale="1.0">100% (Default)</button>
            <button class="mosaic-btn btn-secondary scale-btn ${currentScale == 1.15 ? 'active' : ''}" data-scale="1.15">115%</button>
            <button class="mosaic-btn btn-secondary scale-btn ${currentScale == 1.25 ? 'active' : ''}" data-scale="1.25">125%</button>
          </div>
        </div>
      </div>
    `;
  }

  renderDesktopSection() {
    const taskbarPos = window.settings.get('taskbarPosition');
    const showIcons = window.settings.get('showDesktopIcons');
    const snapIcons = window.settings.get('snapIcons');

    return `
      <div class="settings-panel">
        <h2 class="settings-header">Desktop & Taskbar</h2>
        <p class="settings-subheader">Adjust layout, taskbar alignment, and desktop icon behavior.</p>

        <!-- Taskbar Position -->
        <div class="settings-group">
          <label class="settings-label">Taskbar Position</label>
          <div class="taskbar-pos-picker">
            <label class="radio-label">
              <input type="radio" name="tb-pos" value="bottom" ${taskbarPos === 'bottom' ? 'checked' : ''} />
              <span>Bottom of Screen</span>
            </label>
            <label class="radio-label">
              <input type="radio" name="tb-pos" value="top" ${taskbarPos === 'top' ? 'checked' : ''} />
              <span>Top of Screen</span>
            </label>
          </div>
        </div>

        <!-- Desktop Icons Toggle -->
        <div class="settings-group">
          <label class="settings-label">Desktop Shortcuts</label>
          <div class="toggle-row">
            <label class="switch">
              <input type="checkbox" class="toggle-desktop-icons" ${showIcons ? 'checked' : ''} />
              <span class="slider round"></span>
            </label>
            <span>Show application & folder icons on desktop</span>
          </div>

          <div class="toggle-row" style="margin-top: 10px;">
            <label class="switch">
              <input type="checkbox" class="toggle-snap-icons" ${snapIcons ? 'checked' : ''} />
              <span class="slider round"></span>
            </label>
            <span>Snap desktop icons to grid</span>
          </div>
        </div>

        <!-- Reset Desktop Layout -->
        <div class="settings-group">
          <label class="settings-label">Desktop Layout</label>
          <button class="mosaic-btn btn-secondary btn-reset-icon-pos">Reset Desktop Icon Positions</button>
        </div>
      </div>
    `;
  }

  renderStorageSection() {
    const stats = window.vfs.getStats();
    const formattedSize = (stats.totalSize / 1024).toFixed(1) + ' KB';

    return `
      <div class="settings-panel">
        <h2 class="settings-header">Storage & System</h2>
        <p class="settings-subheader">Manage internal virtual file system and persistence engine.</p>

        <div class="storage-card">
          <div class="storage-title">Virtual File System (IndexedDB)</div>
          <div class="storage-stats-grid">
            <div class="stat-box">
              <div class="stat-value">${stats.files}</div>
              <div class="stat-label">Files</div>
            </div>
            <div class="stat-box">
              <div class="stat-value">${stats.directories}</div>
              <div class="stat-label">Directories</div>
            </div>
            <div class="stat-box">
              <div class="stat-value">${formattedSize}</div>
              <div class="stat-label">Estimated Size</div>
            </div>
          </div>
        </div>

        <div class="settings-group danger-zone">
          <label class="settings-label text-danger">Reset & Recovery</label>
          <p class="text-muted">Restore default files or reset MOSAIC preferences back to factory state.</p>
          <div style="display: flex; gap: 10px; margin-top: 12px;">
            <button class="mosaic-btn btn-secondary btn-reset-vfs">Restore Default File System</button>
            <button class="mosaic-btn btn-danger btn-reset-all">Reset All Settings</button>
          </div>
        </div>
      </div>
    `;
  }

  renderAboutSection() {
    return `
      <div class="settings-panel">
        <h2 class="settings-header">About MOSAIC</h2>
        <p class="settings-subheader">A Miniature Web Desktop Operating Environment</p>

        <div class="about-card">
          <div class="about-logo">
            <svg viewBox="0 0 100 100" width="64" height="64">
              <rect width="100" height="100" rx="20" fill="#1e222b"/>
              <rect x="20" y="20" width="26" height="26" rx="6" fill="#3b82f6"/>
              <rect x="54" y="20" width="26" height="26" rx="6" fill="#10b981"/>
              <rect x="20" y="54" width="26" height="26" rx="6" fill="#f59e0b"/>
              <rect x="54" y="54" width="26" height="26" rx="6" fill="#8b5cf6"/>
            </svg>
          </div>
          <div class="about-info">
            <div class="about-system-title">MOSAIC Desktop</div>
            <div class="about-system-ver">Version 1.0.0 (Vanilla JS Platform)</div>
            <div class="about-system-desc">Architecture: HTML5 + CSS3 + ES6 Modules + IndexedDB Virtual File System. Zero external dependencies.</div>
          </div>
        </div>

        <div class="settings-group">
          <label class="settings-label">Keyboard Shortcuts Cheat Sheet</label>
          <div class="shortcuts-table">
            <div class="sc-row"><kbd>Alt + Tab</kbd> <span>Switch between open applications</span></div>
            <div class="sc-row"><kbd>Escape</kbd> <span>Close launcher menu, modals, and context menus</span></div>
            <div class="sc-row"><kbd>Ctrl + S</kbd> <span>Save active document in Text Editor</span></div>
            <div class="sc-row"><kbd>Ctrl + F</kbd> <span>Find and replace in Text Editor</span></div>
            <div class="sc-row"><kbd>Ctrl + Shift + N</kbd> <span>Create new folder in File Manager</span></div>
            <div class="sc-row"><kbd>Delete</kbd> <span>Delete selected item in File Manager</span></div>
          </div>
        </div>
      </div>
    `;
  }

  bindEvents() {
    const body = this.win.getBody();

    // Section Switching
    const navItems = body.querySelectorAll('.settings-nav-item');
    navItems.forEach(item => {
      item.addEventListener('click', () => {
        this.activeSection = item.dataset.section;
        navItems.forEach(i => i.classList.remove('active'));
        item.classList.add('active');

        const content = body.querySelector('.settings-content');
        if (content) {
          content.innerHTML = this.renderSectionContent();
          this.bindSectionEvents();
        }
      });
    });

    this.bindSectionEvents();
  }

  bindSectionEvents() {
    const body = this.win.getBody();

    // Theme Picker
    const themeOpts = body.querySelectorAll('.theme-option');
    themeOpts.forEach(opt => {
      opt.addEventListener('click', () => {
        const t = opt.dataset.theme;
        themeOpts.forEach(o => o.classList.remove('selected'));
        opt.classList.add('selected');
        window.settings.set('theme', t);
        window.desktop?.showToast('Theme Changed', `Switched to ${t} theme`);
      });
    });

    // Wallpaper Cards
    const wpCards = body.querySelectorAll('.wallpaper-card');
    wpCards.forEach(card => {
      card.addEventListener('click', () => {
        const wp = card.dataset.wallpaper;
        wpCards.forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        window.settings.set('customWallpaper', null);
        window.settings.set('wallpaper', wp);
        window.desktop?.showToast('Wallpaper', `Updated desktop wallpaper`);
      });
    });

    // Custom Wallpaper Upload
    const customInput = body.querySelector('.custom-wallpaper-input');
    customInput?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        window.settings.set('customWallpaper', reader.result);
        window.desktop?.showToast('Wallpaper', 'Custom wallpaper applied');
        this.render();
        this.bindEvents();
      };
      reader.readAsDataURL(file);
    });

    body.querySelector('.remove-custom-wp')?.addEventListener('click', () => {
      window.settings.set('customWallpaper', null);
      window.settings.set('wallpaper', 'charcoal-mesh');
      this.render();
      this.bindEvents();
    });

    // Scale Buttons
    const scaleBtns = body.querySelectorAll('.scale-btn');
    scaleBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const scale = parseFloat(btn.dataset.scale);
        scaleBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        window.settings.set('interfaceScale', scale);
      });
    });

    // Taskbar Position Radios
    const tbRadios = body.querySelectorAll('input[name="tb-pos"]');
    tbRadios.forEach(r => {
      r.addEventListener('change', (e) => {
        if (e.target.checked) {
          window.settings.set('taskbarPosition', e.target.value);
        }
      });
    });

    // Toggle Desktop Icons
    const toggleIcons = body.querySelector('.toggle-desktop-icons');
    toggleIcons?.addEventListener('change', (e) => {
      window.settings.set('showDesktopIcons', e.target.checked);
    });

    // Toggle Snap Icons
    const toggleSnap = body.querySelector('.toggle-snap-icons');
    toggleSnap?.addEventListener('change', (e) => {
      window.settings.set('snapIcons', e.target.checked);
    });

    // Reset Icon Positions
    body.querySelector('.btn-reset-icon-pos')?.addEventListener('click', () => {
      window.settings.set('desktopIconPositions', {});
      window.desktop?.renderDesktopIcons();
      window.desktop?.showToast('Desktop', 'Icon positions reset');
    });

    // Reset VFS
    body.querySelector('.btn-reset-vfs')?.addEventListener('click', () => {
      window.desktop?.showConfirmDialog('Reset File System', 'This will erase all custom files and reseed defaults. Continue?', async () => {
        await window.vfs.resetToDefault();
        window.desktop?.showToast('File System Reset', 'Virtual file system restored to default state');
        this.render();
        this.bindEvents();
      });
    });

    // Reset All Settings
    body.querySelector('.btn-reset-all')?.addEventListener('click', () => {
      window.desktop?.showConfirmDialog('Reset All Settings', 'Reset all system preferences and themes to default?', () => {
        window.settings.reset();
        window.desktop?.showToast('Settings Reset', 'All settings restored to default');
        this.render();
        this.bindEvents();
      });
    });
  }
}

window.SettingsApp = SettingsApp;
