/**
 * MOSAIC Taskbar Component
 * Provides Application Launcher (Start Menu), running window taskbar items,
 * pinned applications, system tray, clock/calendar, and volume slider.
 */

class Taskbar {
  constructor() {
    this.element = null;
    this.launcherOpen = false;
    this.calendarOpen = false;
    this.volumePopupOpen = false;
    this.notificationsOpen = false;
    this.clockInterval = null;
  }

  init(containerElement) {
    this.element = containerElement || document.getElementById('mosaic-taskbar');
    this.render();
    this.bindEvents();
    this.startClock();

    // Listen to WindowManager events to update running taskbar items
    window.windowManager.on('window-created', () => this.updateRunningTasks());
    window.windowManager.on('window-closed', () => this.updateRunningTasks());
    window.windowManager.on('window-focused', () => this.updateRunningTasks());
    window.windowManager.on('window-minimized', () => this.updateRunningTasks());
    window.windowManager.on('window-restored', () => this.updateRunningTasks());
    window.windowManager.on('window-updated', () => this.updateRunningTasks());

    // Listen to settings changes (pinned apps, etc.)
    window.settings.on('change', (data) => {
      if (data.key === 'pinnedApps') {
        this.updateRunningTasks();
      }
    });
  }

  render() {
    this.element.innerHTML = `
      <!-- Launcher Button (Start) -->
      <div class="taskbar-start-section">
        <button class="taskbar-btn taskbar-start-btn" id="start-menu-btn" title="Start">
          <svg viewBox="0 0 100 100" width="18" height="18">
            <rect width="100" height="100" rx="20" fill="#1e222b"/>
            <rect x="20" y="20" width="26" height="26" rx="6" fill="#3b82f6"/>
            <rect x="54" y="20" width="26" height="26" rx="6" fill="#10b981"/>
            <rect x="20" y="54" width="26" height="26" rx="6" fill="#f59e0b"/>
            <rect x="54" y="54" width="26" height="26" rx="6" fill="#8b5cf6"/>
          </svg>
          <span class="start-btn-label">MOSAIC</span>
        </button>
      </div>

      <!-- Pinned & Running Tasks Area -->
      <div class="taskbar-tasks-container" id="taskbar-tasks"></div>

      <!-- System Tray (Clock, Volume, Notifications, Settings, Show Desktop) -->
      <div class="taskbar-tray">
        <!-- Settings Quick Link -->
        <button class="tray-icon-btn tray-btn-settings" title="Settings">
          <svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 15a3 3 0 100-6 3 3 0 000 6z" fill="currentColor"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
        </button>

        <!-- Volume Icon & Flyout -->
        <div class="tray-volume-wrapper">
          <button class="tray-icon-btn tray-btn-volume" title="Volume">
            <svg viewBox="0 0 24 24" width="16" height="16"><path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor"/><path d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          </button>
          <div class="tray-popup volume-popup" style="display:none;">
            <div class="volume-slider-box">
              <span class="vol-icon">🔊</span>
              <input type="range" class="volume-slider" min="0" max="100" value="${window.settings.get('volume')}" />
              <span class="vol-percent">${window.settings.get('volume')}%</span>
            </div>
          </div>
        </div>

        <!-- Notification Bell & Drawer -->
        <div class="tray-notifications-wrapper">
          <button class="tray-icon-btn tray-btn-notifications" title="Notifications">
            <svg viewBox="0 0 24 24" width="16" height="16"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span class="tray-badge" id="tray-unread-badge" style="display:none;">0</span>
          </button>
        </div>

        <!-- Live Clock & Date -->
        <div class="tray-clock-wrapper">
          <div class="tray-clock-btn" title="Calendar & Time">
            <div class="tray-time">12:00 PM</div>
            <div class="tray-date">Jan 01</div>
          </div>
          <div class="tray-popup calendar-popup" style="display:none;">
            <div class="cal-header">
              <span class="cal-title"></span>
            </div>
            <div class="cal-grid"></div>
          </div>
        </div>

        <!-- Show Desktop Peek Button -->
        <div class="tray-show-desktop" title="Show Desktop"></div>
      </div>

      <!-- Start Menu Popup -->
      <div class="mosaic-launcher" id="mosaic-launcher" style="display:none;">
        <div class="launcher-header">
          <div class="launcher-user-profile">
            <div class="launcher-avatar">👤</div>
            <div class="launcher-user-info">
              <div class="launcher-username">MOSAIC User</div>
              <div class="launcher-user-sub">Administrator</div>
            </div>
          </div>
          <button class="launcher-power-btn" title="Reload Environment">
            <svg viewBox="0 0 24 24" width="16" height="16"><path d="M18.36 6.64a9 9 0 11-12.73 0M12 2v10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
          </button>
        </div>

        <div class="launcher-search-box">
          <svg viewBox="0 0 16 16" width="14" height="14"><path d="M7 2a5 5 0 103.5 8.5l3.5 3.5 1-1-3.5-3.5A5 5 0 007 2zm0 2a3 3 0 110 6 3 3 0 010-6z" fill="currentColor"/></svg>
          <input type="text" class="launcher-search-input" placeholder="Type here to search apps..." />
        </div>

        <div class="launcher-body">
          <div class="launcher-recents-section">
            <div class="launcher-section-title">Recent Applications</div>
            <div class="launcher-recents-grid" id="launcher-recents"></div>
          </div>

          <div class="launcher-all-section">
            <div class="launcher-section-title">All Applications</div>
            <div class="launcher-apps-list" id="launcher-all-apps"></div>
          </div>
        </div>
      </div>
    `;

    this.updateRunningTasks();
    this.updateClock();
  }

  updateRunningTasks() {
    const container = document.getElementById('taskbar-tasks');
    if (!container) return;

    const pinnedAppIds = window.settings.get('pinnedApps') || [];
    const allWindows = window.windowManager.getAllWindows();
    const activeWin = window.windowManager.getActiveWindow();

    // Group windows by appId for running indicators
    const runningAppIds = new Set(allWindows.map(w => w.appId));

    let html = '';

    // First render pinned apps
    for (const appId of pinnedAppIds) {
      const appDef = window.appManager.getApp(appId);
      if (!appDef) continue;

      const appWins = window.windowManager.getWindowsByAppId(appId);
      const isRunning = appWins.length > 0;
      const isActive = appWins.some(w => w.id === activeWin?.id && !w.isMinimized);

      html += `
        <div class="taskbar-item pinned-item ${isRunning ? 'running' : ''} ${isActive ? 'active' : ''}" 
             data-app-id="${appId}" title="${appDef.name}">
          <div class="taskbar-item-icon">${appDef.iconHtml}</div>
          ${isRunning ? '<div class="taskbar-running-dot"></div>' : ''}
        </div>
      `;
    }

    // Now render open windows that are NOT in pinned apps, or render all open windows with title
    for (const win of allWindows) {
      if (pinnedAppIds.includes(win.appId)) continue; // Already covered by pinned icon

      const isActive = win.id === activeWin?.id && !win.isMinimized;
      html += `
        <div class="taskbar-item window-item ${isActive ? 'active' : ''} ${win.isMinimized ? 'minimized' : ''}" 
             data-window-id="${win.id}" title="${this.escapeHtml(win.title)}">
          <div class="taskbar-item-icon">${win.iconHtml}</div>
          <span class="taskbar-item-title">${this.escapeHtml(win.title)}</span>
          <div class="taskbar-running-dot"></div>
        </div>
      `;
    }

    container.innerHTML = html;
    this._bindTaskbarItemEvents();
  }

  _bindTaskbarItemEvents() {
    const container = document.getElementById('taskbar-tasks');
    if (!container) return;

    // Pinned app clicks
    const pinnedEls = container.querySelectorAll('.pinned-item');
    pinnedEls.forEach(el => {
      const appId = el.dataset.appId;

      el.addEventListener('click', () => {
        const appWins = window.windowManager.getWindowsByAppId(appId);
        if (appWins.length === 0) {
          window.appManager.launch(appId);
        } else if (appWins.length === 1) {
          const w = appWins[0];
          if (w.isFocused && !w.isMinimized) {
            w.minimize();
          } else {
            if (w.isMinimized) w.restore();
            w.focus();
          }
        } else {
          // Multiple windows: focus the least recently focused or first
          const next = appWins.find(w => !w.isFocused) || appWins[0];
          if (next.isMinimized) next.restore();
          next.focus();
        }
      });

      // Context Menu
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._showTaskbarContextMenu(e, appId, null);
      });
    });

    // Window item clicks
    const winEls = container.querySelectorAll('.window-item');
    winEls.forEach(el => {
      const winId = el.dataset.windowId;
      const win = window.windowManager.getWindow(winId);
      if (!win) return;

      el.addEventListener('click', () => {
        if (win.isFocused && !win.isMinimized) {
          win.minimize();
        } else {
          if (win.isMinimized) win.restore();
          win.focus();
        }
      });

      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._showTaskbarContextMenu(e, win.appId, win);
      });
    });
  }

  _showTaskbarContextMenu(e, appId, winInstance) {
    const appDef = window.appManager.getApp(appId);
    const isPinned = window.settings.isPinned(appId);

    const items = [
      {
        label: appDef ? appDef.name : 'Application',
        icon: appDef?.iconHtml || '🗂️',
        action: () => window.appManager.launch(appId)
      },
      {
        label: isPinned ? 'Unpin from taskbar' : 'Pin to taskbar',
        icon: '📌',
        action: () => {
          window.settings.togglePin(appId);
          this.updateRunningTasks();
        }
      }
    ];

    if (winInstance) {
      items.push({ separator: true });
      if (winInstance.isMinimized) {
        items.push({
          label: 'Restore',
          icon: '🗖',
          action: () => winInstance.restore()
        });
      } else {
        items.push({
          label: 'Minimize',
          icon: '🗕',
          action: () => winInstance.minimize()
        });
      }
      items.push({
        label: 'Close Window',
        icon: '✕',
        danger: true,
        action: () => winInstance.close()
      });
    }

    window.desktop?.showContextMenu(e.clientX, e.clientY, items);
  }

  toggleLauncher() {
    this.launcherOpen = !this.launcherOpen;
    const launcher = document.getElementById('mosaic-launcher');
    const startBtn = document.getElementById('start-menu-btn');
    if (!launcher) return;

    if (this.launcherOpen) {
      this.closeAllPopups();
      this.launcherOpen = true;
      launcher.style.display = 'flex';
      startBtn?.classList.add('active');
      this.renderLauncherContent();
      const search = launcher.querySelector('.launcher-search-input');
      search?.focus();
    } else {
      launcher.style.display = 'none';
      startBtn?.classList.remove('active');
    }
  }

  renderLauncherContent() {
    const launcher = document.getElementById('mosaic-launcher');
    if (!launcher) return;

    const allApps = window.appManager.getAllApps();
    const recentsContainer = document.getElementById('launcher-recents');
    const allAppsContainer = document.getElementById('launcher-all-apps');
    const searchInput = launcher.querySelector('.launcher-search-input');
    const query = (searchInput?.value || '').trim().toLowerCase();

    // Filter apps
    const filteredApps = allApps.filter(app => {
      return app.name.toLowerCase().includes(query) ||
             app.description.toLowerCase().includes(query) ||
             app.category.toLowerCase().includes(query);
    });

    // Render Recent Apps
    if (recentsContainer) {
      const recentIds = window.settings.get('recentApps') || [];
      const recentApps = recentIds.map(id => window.appManager.getApp(id)).filter(Boolean);

      if (recentApps.length === 0 || query) {
        recentsContainer.parentElement.style.display = 'none';
      } else {
        recentsContainer.parentElement.style.display = 'block';
        recentsContainer.innerHTML = recentApps.slice(0, 4).map(app => `
          <div class="launcher-recent-card" data-app-id="${app.id}">
            <div class="launcher-app-icon">${app.iconHtml}</div>
            <div class="launcher-app-name">${this.escapeHtml(app.name)}</div>
          </div>
        `).join('');
      }
    }

    // Render All Apps
    if (allAppsContainer) {
      if (filteredApps.length === 0) {
        allAppsContainer.innerHTML = `<div class="launcher-empty-search">No applications found matching "${this.escapeHtml(query)}"</div>`;
      } else {
        allAppsContainer.innerHTML = filteredApps.map(app => `
          <div class="launcher-app-row" data-app-id="${app.id}">
            <div class="launcher-app-icon">${app.iconHtml}</div>
            <div class="launcher-app-details">
              <div class="launcher-app-name">${this.escapeHtml(app.name)}</div>
              <div class="launcher-app-desc">${this.escapeHtml(app.description)}</div>
            </div>
            <span class="launcher-app-category">${app.category}</span>
          </div>
        `).join('');
      }
    }

    // Bind click handlers to launch
    const rows = launcher.querySelectorAll('[data-app-id]');
    rows.forEach(r => {
      const appId = r.dataset.appId;
      r.addEventListener('click', () => {
        window.appManager.launch(appId);
        this.toggleLauncher();
      });

      r.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._showTaskbarContextMenu(e, appId, null);
      });
    });
  }

  startClock() {
    this.updateClock();
    this.clockInterval = setInterval(() => this.updateClock(), 1000);
  }

  updateClock() {
    const timeEl = this.element.querySelector('.tray-time');
    const dateEl = this.element.querySelector('.tray-date');
    if (!timeEl || !dateEl) return;

    const now = new Date();
    timeEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    dateEl.textContent = now.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  toggleCalendar() {
    this.calendarOpen = !this.calendarOpen;
    const popup = this.element.querySelector('.calendar-popup');
    if (!popup) return;

    if (this.calendarOpen) {
      this.closeAllPopups();
      this.calendarOpen = true;
      popup.style.display = 'block';
      this.renderCalendarGrid();
    } else {
      popup.style.display = 'none';
    }
  }

  renderCalendarGrid() {
    const popup = this.element.querySelector('.calendar-popup');
    if (!popup) return;

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const todayDate = now.getDate();

    const titleEl = popup.querySelector('.cal-title');
    if (titleEl) {
      titleEl.textContent = now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    }

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const grid = popup.querySelector('.cal-grid');
    if (!grid) return;

    const daysOfWeek = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    let html = daysOfWeek.map(d => `<div class="cal-dow">${d}</div>`).join('');

    for (let i = 0; i < firstDay; i++) {
      html += `<div class="cal-cell empty"></div>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const isToday = day === todayDate;
      html += `<div class="cal-cell ${isToday ? 'today' : ''}">${day}</div>`;
    }

    grid.innerHTML = html;
  }

  toggleVolumePopup() {
    this.volumePopupOpen = !this.volumePopupOpen;
    const popup = this.element.querySelector('.volume-popup');
    if (!popup) return;

    if (this.volumePopupOpen) {
      this.closeAllPopups();
      this.volumePopupOpen = true;
      popup.style.display = 'block';
    } else {
      popup.style.display = 'none';
    }
  }

  closeAllPopups() {
    this.launcherOpen = false;
    this.calendarOpen = false;
    this.volumePopupOpen = false;
    this.notificationsOpen = false;

    const launcher = document.getElementById('mosaic-launcher');
    const startBtn = document.getElementById('start-menu-btn');
    const calPopup = this.element.querySelector('.calendar-popup');
    const volPopup = this.element.querySelector('.volume-popup');

    if (launcher) launcher.style.display = 'none';
    if (startBtn) startBtn.classList.remove('active');
    if (calPopup) calPopup.style.display = 'none';
    if (volPopup) volPopup.style.display = 'none';
  }

  escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[m]));
  }

  bindEvents() {
    // Start button
    const startBtn = this.element.querySelector('#start-menu-btn');
    startBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleLauncher();
    });

    // Launcher search
    const launcher = document.getElementById('mosaic-launcher');
    const searchInput = launcher?.querySelector('.launcher-search-input');
    searchInput?.addEventListener('input', () => {
      this.renderLauncherContent();
    });

    // Power reload button
    launcher?.querySelector('.launcher-power-btn')?.addEventListener('click', () => {
      window.desktop?.showConfirmDialog('Reload MOSAIC', 'Reload the desktop environment? Any saved state will persist.', () => {
        window.location.reload();
      });
    });

    // Clock / Calendar
    const clockBtn = this.element.querySelector('.tray-clock-btn');
    clockBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleCalendar();
    });

    // Volume button
    const volBtn = this.element.querySelector('.tray-btn-volume');
    volBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleVolumePopup();
    });

    const volSlider = this.element.querySelector('.volume-slider');
    const volPercent = this.element.querySelector('.vol-percent');
    volSlider?.addEventListener('input', (e) => {
      const val = e.target.value;
      if (volPercent) volPercent.textContent = `${val}%`;
      window.settings.set('volume', parseInt(val, 10));
    });

    // Settings tray button
    this.element.querySelector('.tray-btn-settings')?.addEventListener('click', () => {
      window.appManager.launch('settings');
    });

    // Notification bell button
    this.element.querySelector('.tray-btn-notifications')?.addEventListener('click', (e) => {
      e.stopPropagation();
      window.desktop?.toggleNotificationDrawer();
    });

    // Show Desktop Peek button
    this.element.querySelector('.tray-show-desktop')?.addEventListener('click', () => {
      const allWins = window.windowManager.getAllWindows();
      const anyVisible = allWins.some(w => !w.isMinimized);

      if (anyVisible) {
        allWins.forEach(w => {
          if (!w.isMinimized) w.minimize();
        });
      } else {
        allWins.forEach(w => {
          if (w.isMinimized) w.restore();
        });
      }
    });

    // Close popups when clicking anywhere on desktop
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#mosaic-launcher') && !e.target.closest('#start-menu-btn')) {
        if (this.launcherOpen) this.toggleLauncher();
      }
      if (!e.target.closest('.tray-clock-wrapper')) {
        if (this.calendarOpen) this.toggleCalendar();
      }
      if (!e.target.closest('.tray-volume-wrapper')) {
        if (this.volumePopupOpen) this.toggleVolumePopup();
      }
    });
  }
}

// Global singleton instance
window.taskbar = new Taskbar();
