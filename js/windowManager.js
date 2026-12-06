/**
 * MOSAIC Window Manager
 * Manages window lifecycle, stacking, dragging, 8-way resizing,
 * edge-snapping, minimizing, maximizing, and Alt+Tab window switching.
 */

class WindowManager {
  constructor() {
    this.windows = new Map(); // id -> WindowInstance
    this.activeWindowId = null;
    this.zIndexCounter = 100;
    this.container = null;
    this.snapIndicator = null;
    this.altTabActive = false;
    this.altTabSelectionIndex = 0;
    this.altTabOverlay = null;

    this.listeners = new Map();
  }

  init(containerElement) {
    this.container = containerElement || document.getElementById('window-layer');
    this._createSnapIndicator();
    this._createAltTabOverlay();
    this._setupGlobalKeyboardShortcuts();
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
          console.error(`WindowManager event error [${event}]:`, e);
        }
      }
    }
  }

  _createSnapIndicator() {
    this.snapIndicator = document.createElement('div');
    this.snapIndicator.className = 'mosaic-snap-preview';
    this.snapIndicator.style.display = 'none';
    this.container.appendChild(this.snapIndicator);
  }

  _createAltTabOverlay() {
    this.altTabOverlay = document.createElement('div');
    this.altTabOverlay.className = 'mosaic-alt-tab-overlay';
    this.altTabOverlay.style.display = 'none';
    document.body.appendChild(this.altTabOverlay);
  }

  _setupGlobalKeyboardShortcuts() {
    let altPressed = false;

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Alt') {
        altPressed = true;
      }

      // Alt+Tab
      if (altPressed && e.key === 'Tab') {
        e.preventDefault();
        const wins = Array.from(this.windows.values());
        if (wins.length === 0) return;

        if (!this.altTabActive) {
          this.altTabActive = true;
          this.altTabSelectionIndex = wins.length > 1 ? 1 : 0;
          this._renderAltTabOverlay();
        } else {
          // Cycle
          if (e.shiftKey) {
            this.altTabSelectionIndex = (this.altTabSelectionIndex - 1 + wins.length) % wins.length;
          } else {
            this.altTabSelectionIndex = (this.altTabSelectionIndex + 1) % wins.length;
          }
          this._updateAltTabSelection();
        }
      }

      // Escape key to dismiss modals / alt-tab / menus
      if (e.key === 'Escape') {
        if (this.altTabActive) {
          this.altTabActive = false;
          this.altTabOverlay.style.display = 'none';
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'Alt') {
        altPressed = false;
        if (this.altTabActive) {
          this.altTabActive = false;
          this.altTabOverlay.style.display = 'none';
          const wins = Array.from(this.windows.values());
          const target = wins[this.altTabSelectionIndex];
          if (target) {
            if (target.isMinimized) {
              target.restore();
            }
            target.focus();
          }
        }
      }
    });
  }

  _renderAltTabOverlay() {
    const wins = Array.from(this.windows.values());
    if (wins.length === 0) return;

    this.altTabOverlay.innerHTML = `
      <div class="alt-tab-container">
        <div class="alt-tab-title">Open Applications</div>
        <div class="alt-tab-list">
          ${wins.map((w, idx) => `
            <div class="alt-tab-item ${idx === this.altTabSelectionIndex ? 'selected' : ''}" data-index="${idx}">
              <div class="alt-tab-icon">${w.iconHtml || '🗂️'}</div>
              <div class="alt-tab-name">${this._escapeHtml(w.title)}</div>
              ${w.isMinimized ? '<span class="alt-tab-badge">minimized</span>' : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
    this.altTabOverlay.style.display = 'flex';
  }

  _updateAltTabSelection() {
    const items = this.altTabOverlay.querySelectorAll('.alt-tab-item');
    items.forEach((item, idx) => {
      item.classList.toggle('selected', idx === this.altTabSelectionIndex);
    });
  }

  _escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[m]));
  }

  // --- Window Creation ---
  createWindow(options = {}) {
    const win = new WindowInstance(this, options);
    this.windows.set(win.id, win);
    this.container.appendChild(win.element);

    // Initial positioning
    win.center(options.width || 640, options.height || 440);
    win.focus();

    this.emit('window-created', win);
    return win;
  }

  getWindow(id) {
    return this.windows.get(id) || null;
  }

  getAllWindows() {
    return Array.from(this.windows.values());
  }

  getWindowsByAppId(appId) {
    return Array.from(this.windows.values()).filter(w => w.appId === appId);
  }

  getActiveWindow() {
    return this.windows.get(this.activeWindowId) || null;
  }

  focusWindow(id) {
    const win = this.windows.get(id);
    if (!win) return;

    if (this.activeWindowId === id && !win.isMinimized) {
      return;
    }

    if (win.isMinimized) {
      win.restore();
    }

    // Deactivate previous active window
    if (this.activeWindowId && this.activeWindowId !== id) {
      const prev = this.windows.get(this.activeWindowId);
      if (prev) {
        prev.element.classList.remove('active-window');
        prev.isFocused = false;
      }
    }

    this.zIndexCounter += 2;
    win.zIndex = this.zIndexCounter;
    win.element.style.zIndex = win.zIndex;
    win.element.classList.add('active-window');
    win.isFocused = true;
    this.activeWindowId = id;

    this.emit('window-focused', win);
  }

  closeWindow(id) {
    const win = this.windows.get(id);
    if (!win) return;

    // Check unsaved prompt or app closing hook
    if (win.onBeforeClose && typeof win.onBeforeClose === 'function') {
      const canClose = win.onBeforeClose();
      if (canClose === false) return; // Cancel close
    }

    if (win.appInstance && typeof win.appInstance.destroy === 'function') {
      try {
        win.appInstance.destroy();
      } catch (err) {
        console.error('Error during appInstance.destroy():', err);
      }
    }

    win.destroy();
    this.windows.delete(id);

    this.emit('window-closed', { id, appId: win.appId });

    // Focus next highest window
    if (this.activeWindowId === id) {
      this.activeWindowId = null;
      let highestZ = -1;
      let nextWin = null;
      for (const w of this.windows.values()) {
        if (!w.isMinimized && w.zIndex > highestZ) {
          highestZ = w.zIndex;
          nextWin = w;
        }
      }
      if (nextWin) {
        nextWin.focus();
      }
    }
  }

  showSnapPreview(rect) {
    if (!rect) {
      this.snapIndicator.style.display = 'none';
      return;
    }
    this.snapIndicator.style.display = 'block';
    this.snapIndicator.style.left = `${rect.x}px`;
    this.snapIndicator.style.top = `${rect.y}px`;
    this.snapIndicator.style.width = `${rect.width}px`;
    this.snapIndicator.style.height = `${rect.height}px`;
  }

  hideSnapPreview() {
    this.snapIndicator.style.display = 'none';
  }
}

/**
 * WindowInstance
 * Represents a single application window on the desktop.
 */
class WindowInstance {
  constructor(wm, options = {}) {
    this.wm = wm;
    this.id = options.id || 'win_' + Math.random().toString(36).substring(2, 9);
    this.appId = options.appId || 'unknown';
    this.title = options.title || 'Application';
    this.iconHtml = options.iconHtml || '🗂️';
    this.minWidth = options.minWidth || 320;
    this.minHeight = options.minHeight || 200;
    this.initialWidth = options.width || 640;
    this.initialHeight = options.height || 440;

    this.x = 0;
    this.y = 0;
    this.width = this.initialWidth;
    this.height = this.initialHeight;

    this.isMinimized = false;
    this.isMaximized = false;
    this.isSnapped = null; // 'left' | 'right' | null
    this.isFocused = false;
    this.zIndex = 100;

    this.savedState = null; // { x, y, width, height }
    this.appInstance = null;
    this.onBeforeClose = options.onBeforeClose || null;

    this.element = this._createDOM();
    this._bindEvents();
  }

  _createDOM() {
    const el = document.createElement('div');
    el.className = 'mosaic-window';
    el.id = this.id;
    el.style.width = `${this.width}px`;
    el.style.height = `${this.height}px`;

    el.innerHTML = `
      <div class="window-titlebar">
        <div class="window-titlebar-left">
          <span class="window-icon">${this.iconHtml}</span>
          <span class="window-title">${this.wm._escapeHtml(this.title)}</span>
        </div>
        <div class="window-controls">
          <button class="win-btn win-btn-minimize" title="Minimize" aria-label="Minimize">
            <svg viewBox="0 0 10 10" width="10" height="10"><path d="M1 8h8" stroke="currentColor" stroke-width="1.5"/></svg>
          </button>
          <button class="win-btn win-btn-maximize" title="Maximize" aria-label="Maximize">
            <svg class="icon-maximize" viewBox="0 0 10 10" width="10" height="10"><rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>
            <svg class="icon-restore" viewBox="0 0 10 10" width="10" height="10" style="display:none;"><path d="M3 1.5h5.5v5.5M1.5 3h5.5v5.5H1.5z" fill="none" stroke="currentColor" stroke-width="1"/></svg>
          </button>
          <button class="win-btn win-btn-close" title="Close" aria-label="Close">
            <svg viewBox="0 0 10 10" width="10" height="10"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" stroke-width="1.3"/></svg>
          </button>
        </div>
      </div>
      <div class="window-body"></div>
      
      <!-- 8-way Resize handles -->
      <div class="resize-handle rh-n" data-direction="n"></div>
      <div class="resize-handle rh-s" data-direction="s"></div>
      <div class="resize-handle rh-e" data-direction="e"></div>
      <div class="resize-handle rh-w" data-direction="w"></div>
      <div class="resize-handle rh-ne" data-direction="ne"></div>
      <div class="resize-handle rh-nw" data-direction="nw"></div>
      <div class="resize-handle rh-se" data-direction="se"></div>
      <div class="resize-handle rh-sw" data-direction="sw"></div>
    `;

    return el;
  }

  getBody() {
    return this.element.querySelector('.window-body');
  }

  setTitle(title) {
    this.title = title;
    const t = this.element.querySelector('.window-title');
    if (t) t.textContent = title;
    this.wm.emit('window-updated', this);
  }

  center(w, h) {
    const parent = this.wm.container;
    const parentWidth = parent.clientWidth || window.innerWidth;
    const parentHeight = parent.clientHeight || window.innerHeight;

    this.width = Math.min(w || this.width, parentWidth - 40);
    this.height = Math.min(h || this.height, parentHeight - 40);

    // Stagger slightly so multiple windows don't overlap exactly
    const offset = (this.wm.windows.size % 6) * 24;
    this.x = Math.max(20, Math.round((parentWidth - this.width) / 2) + offset);
    this.y = Math.max(20, Math.round((parentHeight - this.height) / 2) + offset);

    this.updatePositionAndSize();
  }

  updatePositionAndSize() {
    this.element.style.left = `${this.x}px`;
    this.element.style.top = `${this.y}px`;
    this.element.style.width = `${this.width}px`;
    this.element.style.height = `${this.height}px`;
  }

  focus() {
    this.wm.focusWindow(this.id);
  }

  minimize() {
    this.isMinimized = true;
    this.element.classList.add('minimized');
    this.wm.emit('window-minimized', this);

    // Give focus to next top window
    let highestZ = -1;
    let next = null;
    for (const w of this.wm.windows.values()) {
      if (w.id !== this.id && !w.isMinimized && w.zIndex > highestZ) {
        highestZ = w.zIndex;
        next = w;
      }
    }
    if (next) {
      next.focus();
    } else {
      this.wm.activeWindowId = null;
    }
  }

  restore() {
    this.isMinimized = false;
    this.element.classList.remove('minimized');
    this.focus();
    this.wm.emit('window-restored', this);
  }

  maximize() {
    if (this.isMaximized) {
      this.unmaximize();
      return;
    }

    // Save previous geometry
    this.savedState = {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      isSnapped: this.isSnapped
    };

    const container = this.wm.container;
    this.x = 0;
    this.y = 0;
    this.width = container.clientWidth;
    this.height = container.clientHeight;

    this.isMaximized = true;
    this.isSnapped = null;
    this.element.classList.add('maximized');
    this.element.classList.remove('snapped-left', 'snapped-right');
    this._toggleMaximizeIcon(true);
    this.updatePositionAndSize();
    this.focus();

    this.wm.emit('window-maximized', this);
  }

  unmaximize() {
    if (!this.isMaximized && !this.isSnapped) return;

    if (this.savedState) {
      this.x = this.savedState.x;
      this.y = this.savedState.y;
      this.width = this.savedState.width;
      this.height = this.savedState.height;
    }

    this.isMaximized = false;
    this.isSnapped = null;
    this.element.classList.remove('maximized', 'snapped-left', 'snapped-right');
    this._toggleMaximizeIcon(false);
    this.updatePositionAndSize();
    this.focus();

    this.wm.emit('window-restored', this);
  }

  snap(side) {
    // side: 'left' | 'right' | 'top'
    if (side === 'top') {
      this.maximize();
      return;
    }

    if (!this.savedState && !this.isSnapped && !this.isMaximized) {
      this.savedState = {
        x: this.x,
        y: this.y,
        width: this.width,
        height: this.height
      };
    }

    const container = this.wm.container;
    const halfWidth = Math.floor(container.clientWidth / 2);
    const fullHeight = container.clientHeight;

    this.isMaximized = false;
    this.element.classList.remove('maximized');
    this._toggleMaximizeIcon(false);

    if (side === 'left') {
      this.x = 0;
      this.y = 0;
      this.width = halfWidth;
      this.height = fullHeight;
      this.isSnapped = 'left';
      this.element.classList.add('snapped-left');
      this.element.classList.remove('snapped-right');
    } else if (side === 'right') {
      this.x = halfWidth;
      this.y = 0;
      this.width = halfWidth;
      this.height = fullHeight;
      this.isSnapped = 'right';
      this.element.classList.add('snapped-right');
      this.element.classList.remove('snapped-left');
    }

    this.updatePositionAndSize();
    this.focus();
    this.wm.emit('window-snapped', { window: this, side });
  }

  close() {
    this.wm.closeWindow(this.id);
  }

  _toggleMaximizeIcon(isMax) {
    const iconMax = this.element.querySelector('.icon-maximize');
    const iconRestore = this.element.querySelector('.icon-restore');
    if (iconMax && iconRestore) {
      iconMax.style.display = isMax ? 'none' : 'block';
      iconRestore.style.display = isMax ? 'block' : 'none';
    }
  }

  _bindEvents() {
    // Focus on mousedown / touch
    this.element.addEventListener('mousedown', () => {
      this.focus();
    });

    // Titlebar double click maximize / restore
    const titlebar = this.element.querySelector('.window-titlebar');
    titlebar.addEventListener('dblclick', (e) => {
      if (e.target.closest('.window-controls')) return;
      if (this.isMaximized || this.isSnapped) {
        this.unmaximize();
      } else {
        this.maximize();
      }
    });

    // Window controls
    const btnMin = this.element.querySelector('.win-btn-minimize');
    const btnMax = this.element.querySelector('.win-btn-maximize');
    const btnClose = this.element.querySelector('.win-btn-close');

    btnMin.addEventListener('click', (e) => {
      e.stopPropagation();
      this.minimize();
    });

    btnMax.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.isMaximized || this.isSnapped) {
        this.unmaximize();
      } else {
        this.maximize();
      }
    });

    btnClose.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });

    // Dragging setup
    this._setupDragging(titlebar);

    // Resizing setup
    this._setupResizing();
  }

  _setupDragging(handle) {
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let initialWinX = 0;
    let initialWinY = 0;
    let pendingSnap = null;

    const onPointerDown = (e) => {
      if (e.target.closest('.window-controls')) return;
      if (e.button !== 0) return; // Primary button only

      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      initialWinX = this.x;
      initialWinY = this.y;

      document.body.classList.add('mosaic-dragging-window');
      this.element.classList.add('dragging');

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    };

    const onPointerMove = (e) => {
      if (!isDragging) return;

      const deltaX = e.clientX - startX;
      const deltaY = e.clientY - startY;

      // If dragging while maximized or snapped, restore geometry smoothly centered on pointer
      if (this.isMaximized || this.isSnapped) {
        const restoreWidth = this.savedState ? this.savedState.width : this.initialWidth;
        const restoreHeight = this.savedState ? this.savedState.height : this.initialHeight;

        // Position window so pointer maintains relative proportion on titlebar
        const pointerRatioX = Math.min(Math.max((e.clientX - this.x) / this.width, 0.2), 0.8);
        this.unmaximize();
        this.width = restoreWidth;
        this.height = restoreHeight;
        this.x = Math.round(e.clientX - (restoreWidth * pointerRatioX));
        this.y = Math.max(0, e.clientY - 15);
        initialWinX = this.x;
        initialWinY = this.y;
        startX = e.clientX;
        startY = e.clientY;
        this.updatePositionAndSize();
        return;
      }

      let newX = initialWinX + deltaX;
      let newY = initialWinY + deltaY;

      const container = this.wm.container;
      const cWidth = container.clientWidth;
      const cHeight = container.clientHeight;

      // Keep titlebar within desktop view (prevent permanently inaccessible windows)
      const minVisibleHeader = 50;
      newX = Math.max(-this.width + minVisibleHeader, Math.min(newX, cWidth - minVisibleHeader));
      newY = Math.max(0, Math.min(newY, cHeight - 35));

      this.x = newX;
      this.y = newY;
      this.updatePositionAndSize();

      // Check Edge Snapping Preview
      const snapThreshold = 18;
      if (e.clientX <= snapThreshold) {
        pendingSnap = 'left';
        this.wm.showSnapPreview({
          x: 0,
          y: 0,
          width: Math.floor(cWidth / 2),
          height: cHeight
        });
      } else if (e.clientX >= cWidth - snapThreshold) {
        pendingSnap = 'right';
        this.wm.showSnapPreview({
          x: Math.floor(cWidth / 2),
          y: 0,
          width: Math.floor(cWidth / 2),
          height: cHeight
        });
      } else if (e.clientY <= snapThreshold) {
        pendingSnap = 'top';
        this.wm.showSnapPreview({
          x: 0,
          y: 0,
          width: cWidth,
          height: cHeight
        });
      } else {
        pendingSnap = null;
        this.wm.hideSnapPreview();
      }
    };

    const onPointerUp = () => {
      if (!isDragging) return;
      isDragging = false;
      document.body.classList.remove('mosaic-dragging-window');
      this.element.classList.remove('dragging');
      this.wm.hideSnapPreview();

      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      if (pendingSnap) {
        this.snap(pendingSnap);
        pendingSnap = null;
      }
    };

    handle.addEventListener('pointerdown', onPointerDown);
  }

  _setupResizing() {
    const handles = this.element.querySelectorAll('.resize-handle');

    handles.forEach(handle => {
      const direction = handle.dataset.direction;

      const onPointerDown = (e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        e.preventDefault();

        // If maximized or snapped, resizing un-maximizes first
        if (this.isMaximized || this.isSnapped) {
          const prev = Object.assign({}, this.savedState);
          this.unmaximize();
          if (prev) {
            this.x = prev.x;
            this.y = prev.y;
            this.width = prev.width;
            this.height = prev.height;
            this.updatePositionAndSize();
          }
        }

        const startX = e.clientX;
        const startY = e.clientY;
        const initialX = this.x;
        const initialY = this.y;
        const initialW = this.width;
        const initialH = this.height;

        document.body.classList.add('mosaic-resizing-window');
        this.element.classList.add('resizing');

        const onPointerMove = (moveEvt) => {
          const deltaX = moveEvt.clientX - startX;
          const deltaY = moveEvt.clientY - startY;

          let newX = initialX;
          let newY = initialY;
          let newW = initialW;
          let newH = initialH;

          // Horizontal
          if (direction.includes('e')) {
            newW = Math.max(this.minWidth, initialW + deltaX);
          } else if (direction.includes('w')) {
            const desiredW = initialW - deltaX;
            if (desiredW >= this.minWidth) {
              newW = desiredW;
              newX = initialX + deltaX;
            } else {
              newW = this.minWidth;
              newX = initialX + (initialW - this.minWidth);
            }
          }

          // Vertical
          if (direction.includes('s')) {
            newH = Math.max(this.minHeight, initialH + deltaY);
          } else if (direction.includes('n')) {
            const desiredH = initialH - deltaY;
            if (desiredH >= this.minHeight) {
              newH = desiredH;
              newY = initialY + deltaY;
            } else {
              newH = this.minHeight;
              newY = initialY + (initialH - this.minHeight);
            }
          }

          this.x = newX;
          this.y = newY;
          this.width = newW;
          this.height = newH;
          this.updatePositionAndSize();
        };

        const onPointerUp = () => {
          document.body.classList.remove('mosaic-resizing-window');
          this.element.classList.remove('resizing');
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
        };

        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
      };

      handle.addEventListener('pointerdown', onPointerDown);
    });
  }

  destroy() {
    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }
}

// Global singleton instance
window.windowManager = new WindowManager();
