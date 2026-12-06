/**
 * MOSAIC Desktop Shell
 * Manages desktop icons, repositioning & snapping, marquee selection,
 * desktop context menus, notification toasts & center, and modal dialogs.
 */

class DesktopShell {
  constructor() {
    this.desktopEl = null;
    this.iconsContainer = null;
    this.selectedIconIds = new Set();
    this.contextMenuEl = null;
    this.toastContainer = null;
    this.notificationDrawer = null;
    this.notifications = [];
    this.activeModal = null;
  }

  init() {
    this.desktopEl = document.getElementById('mosaic-desktop');
    this.iconsContainer = document.getElementById('desktop-icons-container');
    this._createToastContainer();
    this._createContextMenuElement();
    this._createNotificationDrawer();

    this.renderDesktopIcons();
    this.bindEvents();
    this._setupMarqueeSelection();

    // Listen to filesystem changes to update desktop icons
    window.vfs.on('change', (data) => {
      // If desktop directory or its children changed, re-render
      const desktopNode = window.vfs.getNodeByPath('/Desktop');
      if (desktopNode && (data.parentId === desktopNode.id || data.node?.parentId === desktopNode.id || data.type === 'reset')) {
        this.renderDesktopIcons();
      }
    });
  }

  _createToastContainer() {
    this.toastContainer = document.createElement('div');
    this.toastContainer.className = 'mosaic-toast-container';
    document.body.appendChild(this.toastContainer);
  }

  _createContextMenuElement() {
    this.contextMenuEl = document.createElement('div');
    this.contextMenuEl.className = 'mosaic-context-menu';
    this.contextMenuEl.style.display = 'none';
    document.body.appendChild(this.contextMenuEl);
  }

  _createNotificationDrawer() {
    this.notificationDrawer = document.createElement('div');
    this.notificationDrawer.className = 'mosaic-notification-drawer';
    this.notificationDrawer.style.display = 'none';
    this.notificationDrawer.innerHTML = `
      <div class="drawer-header">
        <span class="drawer-title">Notifications</span>
        <button class="drawer-clear-btn">Clear All</button>
      </div>
      <div class="drawer-list">
        <div class="drawer-empty">No notifications</div>
      </div>
    `;
    document.body.appendChild(this.notificationDrawer);

    this.notificationDrawer.querySelector('.drawer-clear-btn')?.addEventListener('click', () => {
      this.notifications = [];
      this.updateNotificationDrawer();
      this.updateTrayBadge();
    });
  }

  renderDesktopIcons() {
    if (!this.iconsContainer) return;
    this.iconsContainer.innerHTML = '';

    const snapEnabled = window.settings.get('snapIcons');
    const items = [];

    // 1. Fixed App Shortcuts
    const appShortcuts = [
      { id: 'app-fileManager', name: 'File Manager', type: 'app', appId: 'fileManager', icon: `<svg viewBox="0 0 24 24" width="40" height="40"><path d="M2 6a2 2 0 012-2h4.5a2 2 0 011.6.8L12 7h8a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" fill="#f59e0b"/></svg>` },
      { id: 'app-textEditor', name: 'Text Editor', type: 'app', appId: 'textEditor', icon: `<svg viewBox="0 0 24 24" width="40" height="40"><path d="M4 3h16a2 2 0 012 2v14a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2z" fill="#3b82f6"/><path d="M7 7h10M7 11h10M7 15h6" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/></svg>` },
      { id: 'app-terminal', name: 'Terminal', type: 'app', appId: 'terminal', icon: `<svg viewBox="0 0 24 24" width="40" height="40"><rect width="24" height="24" rx="5" fill="#1e222b"/><path d="M6 8l5 4-5 4M12 16h6" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>` },
      { id: 'app-calculator', name: 'Calculator', type: 'app', appId: 'calculator', icon: `<svg viewBox="0 0 24 24" width="40" height="40"><rect width="24" height="24" rx="5" fill="#3b82f6"/><rect x="5" y="4" width="14" height="5" rx="1" fill="#1e293b"/><circle cx="7" cy="13" r="1.5" fill="#ffffff"/><circle cx="12" cy="13" r="1.5" fill="#ffffff"/><circle cx="17" cy="13" r="1.5" fill="#ffffff"/><circle cx="7" cy="18" r="1.5" fill="#ffffff"/><circle cx="12" cy="18" r="1.5" fill="#ffffff"/><circle cx="17" cy="18" r="1.5" fill="#ffffff"/></svg>` },
      { id: 'app-settings', name: 'Settings', type: 'app', appId: 'settings', icon: `<svg viewBox="0 0 24 24" width="40" height="40"><circle cx="12" cy="12" r="3" fill="#94a3b8"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" fill="none" stroke="#94a3b8" stroke-width="1.8"/></svg>` }
    ];

    items.push(...appShortcuts);

    // 2. VFS Desktop Files and Folders
    const desktopNode = window.vfs.getNodeByPath('/Desktop');
    if (desktopNode) {
      const vfsChildren = window.vfs.getChildren(desktopNode.id);
      for (const node of vfsChildren) {
        items.push({
          id: 'vfs-' + node.id,
          name: node.name,
          type: 'vfs',
          node: node,
          icon: this._getVfsIcon(node)
        });
      }
    }

    // Render elements
    items.forEach((item, index) => {
      const el = document.createElement('div');
      el.className = `desktop-icon ${this.selectedIconIds.has(item.id) ? 'selected' : ''}`;
      el.dataset.id = item.id;
      el.dataset.type = item.type;
      if (item.appId) el.dataset.appId = item.appId;
      if (item.node) el.dataset.nodeId = item.node.id;

      el.innerHTML = `
        <div class="desktop-icon-img">${item.icon}</div>
        <div class="desktop-icon-label" title="${this.escapeHtml(item.name)}">${this.escapeHtml(item.name)}</div>
      `;

      // Position logic: custom saved position or auto grid flow
      const customPos = window.settings.getIconPosition(item.id);
      if (customPos) {
        el.style.position = 'absolute';
        el.style.left = `${customPos.x}px`;
        el.style.top = `${customPos.y}px`;
      } else {
        // Compute default grid coordinates (column-first flow like standard desktop)
        const colWidth = 96;
        const rowHeight = 100;
        const maxRows = Math.max(4, Math.floor((this.desktopEl.clientHeight - 60) / rowHeight));
        const col = Math.floor(index / maxRows);
        const row = index % maxRows;

        const defaultX = 20 + (col * colWidth);
        const defaultY = 20 + (row * rowHeight);

        el.style.position = 'absolute';
        el.style.left = `${defaultX}px`;
        el.style.top = `${defaultY}px`;
      }

      this._setupIconDragging(el, item);
      this.iconsContainer.appendChild(el);
    });
  }

  _getVfsIcon(node) {
    if (node.type === 'directory') {
      return `<svg viewBox="0 0 24 24" width="40" height="40"><path d="M2 6a2 2 0 012-2h4.5a2 2 0 011.6.8L12 7h8a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" fill="#f59e0b"/></svg>`;
    }

    const ext = node.name.split('.').pop().toLowerCase();
    switch (ext) {
      case 'md':
        return `<svg viewBox="0 0 24 24" width="40" height="40"><path d="M4 3h16a2 2 0 012 2v14a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2z" fill="#3b82f6"/><path d="M6 15V9h2.5l2 3 2-3H15v6h-2v-3.5L11.5 13h-1L9 11.5V15H6zm11-1.5l2-2h-1.5V9h-1v2.5H15l2 2z" fill="#ffffff"/></svg>`;
      case 'json':
        return `<svg viewBox="0 0 24 24" width="40" height="40"><path d="M4 3h16a2 2 0 012 2v14a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2z" fill="#10b981"/><text x="12" y="15" text-anchor="middle" font-size="7" font-weight="bold" fill="#ffffff">{ ; }</text></svg>`;
      case 'svg':
      case 'png':
      case 'jpg':
      case 'jpeg':
        return `<svg viewBox="0 0 24 24" width="40" height="40"><path d="M4 3h16a2 2 0 012 2v14a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2z" fill="#8b5cf6"/><circle cx="8.5" cy="8.5" r="1.5" fill="#ffffff"/><path d="M20 15l-5-5-8 8h13z" fill="#ffffff" opacity="0.8"/></svg>`;
      default:
        return `<svg viewBox="0 0 24 24" width="40" height="40"><path d="M5 3h10l5 5v13a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z" fill="#64748b"/><path d="M15 3v5h5M8 12h8M8 16h6" stroke="#ffffff" stroke-width="1.5"/></svg>`;
    }
  }

  _setupIconDragging(el, item) {
    let isDragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let initialLeft = 0;
    let initialTop = 0;

    const onPointerDown = (e) => {
      if (e.button !== 0) return; // primary click only
      e.stopPropagation();

      // Selection handling
      if (!e.ctrlKey && !e.metaKey && !this.selectedIconIds.has(item.id)) {
        this.deselectAllIcons();
      }
      this.selectedIconIds.add(item.id);
      el.classList.add('selected');

      startX = e.clientX;
      startY = e.clientY;
      initialLeft = parseInt(el.style.left, 10) || el.offsetLeft;
      initialTop = parseInt(el.style.top, 10) || el.offsetTop;
      moved = false;

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    };

    const onPointerMove = (e) => {
      const deltaX = e.clientX - startX;
      const deltaY = e.clientY - startY;

      if (!moved && (Math.abs(deltaX) > 4 || Math.abs(deltaY) > 4)) {
        moved = true;
        isDragging = true;
        el.classList.add('dragging');
      }

      if (isDragging) {
        let newX = initialLeft + deltaX;
        let newY = initialTop + deltaY;

        // Boundaries
        const maxW = this.desktopEl.clientWidth - 80;
        const maxH = this.desktopEl.clientHeight - 90;
        newX = Math.max(10, Math.min(newX, maxW));
        newY = Math.max(10, Math.min(newY, maxH));

        el.style.left = `${newX}px`;
        el.style.top = `${newY}px`;
      }
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      if (isDragging) {
        isDragging = false;
        el.classList.remove('dragging');

        let finalX = parseInt(el.style.left, 10);
        let finalY = parseInt(el.style.top, 10);

        // Snap to grid if enabled
        if (window.settings.get('snapIcons')) {
          const colWidth = 96;
          const rowHeight = 100;
          finalX = Math.round((finalX - 20) / colWidth) * colWidth + 20;
          finalY = Math.round((finalY - 20) / rowHeight) * rowHeight + 20;
          finalX = Math.max(20, finalX);
          finalY = Math.max(20, finalY);

          el.style.left = `${finalX}px`;
          el.style.top = `${finalY}px`;
        }

        window.settings.setIconPosition(item.id, finalX, finalY);
      }
    };

    el.addEventListener('pointerdown', onPointerDown);

    // Double click to open
    el.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      this.openDesktopItem(item);
    });

    // Right-click context menu
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!this.selectedIconIds.has(item.id)) {
        this.deselectAllIcons();
        this.selectedIconIds.add(item.id);
        el.classList.add('selected');
      }
      this._showIconContextMenu(e, item);
    });
  }

  openDesktopItem(item) {
    if (item.type === 'app') {
      window.appManager.launch(item.appId);
    } else if (item.type === 'vfs') {
      const node = item.node;
      if (node.type === 'directory') {
        const path = window.vfs.getPath(node);
        window.appManager.launch('fileManager', { path });
      } else {
        const path = window.vfs.getPath(node);
        window.appManager.launch('textEditor', { path });
      }
    }
  }

  deselectAllIcons() {
    this.selectedIconIds.clear();
    const icons = this.iconsContainer.querySelectorAll('.desktop-icon');
    icons.forEach(i => i.classList.remove('selected'));
  }

  _setupMarqueeSelection() {
    let isSelecting = false;
    let startX = 0;
    let startY = 0;
    let selectionBox = null;

    this.desktopEl.addEventListener('pointerdown', (e) => {
      // Ignore if clicking window, taskbar, context menu, or icons
      if (e.target.closest('.mosaic-window') ||
          e.target.closest('#mosaic-taskbar') ||
          e.target.closest('.mosaic-context-menu') ||
          e.target.closest('.desktop-icon') ||
          e.target.closest('.mosaic-dialog-backdrop')) {
        return;
      }

      if (e.button !== 0) return;

      this.deselectAllIcons();
      this.hideContextMenu();

      isSelecting = true;
      startX = e.clientX;
      startY = e.clientY;

      selectionBox = document.createElement('div');
      selectionBox.className = 'mosaic-selection-box';
      selectionBox.style.left = `${startX}px`;
      selectionBox.style.top = `${startY}px`;
      selectionBox.style.width = '0px';
      selectionBox.style.height = '0px';
      document.body.appendChild(selectionBox);

      const onPointerMove = (moveEvt) => {
        if (!isSelecting) return;

        const currentX = moveEvt.clientX;
        const currentY = moveEvt.clientY;

        const boxX = Math.min(startX, currentX);
        const boxY = Math.min(startY, currentY);
        const boxW = Math.abs(currentX - startX);
        const boxH = Math.abs(currentY - startY);

        selectionBox.style.left = `${boxX}px`;
        selectionBox.style.top = `${boxY}px`;
        selectionBox.style.width = `${boxW}px`;
        selectionBox.style.height = `${boxH}px`;

        // Check icon intersections
        const icons = this.iconsContainer.querySelectorAll('.desktop-icon');
        icons.forEach(iconEl => {
          const rect = iconEl.getBoundingClientRect();
          const intersects = !(rect.right < boxX ||
                               rect.left > boxX + boxW ||
                               rect.bottom < boxY ||
                               rect.top > boxY + boxH);

          const id = iconEl.dataset.id;
          if (intersects) {
            this.selectedIconIds.add(id);
            iconEl.classList.add('selected');
          } else {
            this.selectedIconIds.delete(id);
            iconEl.classList.remove('selected');
          }
        });
      };

      const onPointerUp = () => {
        isSelecting = false;
        if (selectionBox && selectionBox.parentNode) {
          selectionBox.parentNode.removeChild(selectionBox);
        }
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    });
  }

  // --- Context Menus ---
  showContextMenu(x, y, items) {
    this.contextMenuEl.innerHTML = '';
    const list = document.createElement('div');
    list.className = 'context-menu-list';

    items.forEach(item => {
      if (item.separator) {
        const sep = document.createElement('div');
        sep.className = 'context-menu-separator';
        list.appendChild(sep);
        return;
      }

      const row = document.createElement('div');
      row.className = `context-menu-item ${item.danger ? 'danger' : ''} ${item.disabled ? 'disabled' : ''}`;
      row.innerHTML = `
        <span class="ctx-icon">${item.icon || ''}</span>
        <span class="ctx-label">${item.label}</span>
        ${item.shortcut ? `<span class="ctx-shortcut">${item.shortcut}</span>` : ''}
      `;

      if (!item.disabled) {
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          this.hideContextMenu();
          if (typeof item.action === 'function') {
            item.action();
          }
        });
      }

      list.appendChild(row);
    });

    this.contextMenuEl.appendChild(list);
    this.contextMenuEl.style.display = 'block';

    // Position adjustment to avoid viewport overflow
    const menuW = 210;
    const menuH = list.offsetHeight || 240;
    const winW = window.innerWidth;
    const winH = window.innerHeight;

    let posX = x;
    let posY = y;
    if (posX + menuW > winW) posX = winW - menuW - 10;
    if (posY + menuH > winH) posY = winH - menuH - 10;

    this.contextMenuEl.style.left = `${Math.max(10, posX)}px`;
    this.contextMenuEl.style.top = `${Math.max(10, posY)}px`;
  }

  hideContextMenu() {
    if (this.contextMenuEl) {
      this.contextMenuEl.style.display = 'none';
    }
  }

  _showDesktopContextMenu(e) {
    const items = [
      {
        label: 'New Folder',
        icon: '📁',
        action: () => {
          this.showPromptDialog('New Desktop Folder', 'Enter folder name:', 'New Folder', async (name) => {
            if (!name) return;
            try {
              const desktopNode = window.vfs.getNodeByPath('/Desktop');
              await window.vfs.createDirectory(desktopNode.id, name);
              this.renderDesktopIcons();
              this.showToast('Created', `Created folder "${name}"`);
            } catch (err) {
              this.showToast('Error', err.message, 'error');
            }
          });
        }
      },
      {
        label: 'New Text Document',
        icon: '📄',
        action: () => {
          this.showPromptDialog('New Text Document', 'Enter file name:', 'New Document.txt', async (name) => {
            if (!name) return;
            try {
              const desktopNode = window.vfs.getNodeByPath('/Desktop');
              await window.vfs.createFile(desktopNode.id, name, '');
              this.renderDesktopIcons();
              this.showToast('Created', `Created file "${name}"`);
            } catch (err) {
              this.showToast('Error', err.message, 'error');
            }
          });
        }
      },
      { separator: true },
      {
        label: 'Arrange / Reset Icons',
        icon: '🔲',
        action: () => {
          window.settings.set('desktopIconPositions', {});
          this.renderDesktopIcons();
          this.showToast('Desktop', 'Icons rearranged');
        }
      },
      {
        label: 'Refresh Desktop',
        icon: '🔄',
        action: () => {
          this.renderDesktopIcons();
          this.showToast('Desktop', 'Refreshed');
        }
      },
      { separator: true },
      {
        label: 'Display & Wallpapers',
        icon: '🎨',
        action: () => window.appManager.launch('settings')
      }
    ];

    this.showContextMenu(e.clientX, e.clientY, items);
  }

  _showIconContextMenu(e, item) {
    const items = [
      {
        label: 'Open',
        icon: '📂',
        action: () => this.openDesktopItem(item)
      }
    ];

    if (item.type === 'vfs') {
      items.push(
        { separator: true },
        {
          label: 'Rename',
          icon: '✏️',
          action: () => {
            this.showPromptDialog('Rename Item', 'Enter new name:', item.node.name, async (newName) => {
              if (!newName || newName === item.node.name) return;
              try {
                await window.vfs.rename(item.node.id, newName);
                this.renderDesktopIcons();
                this.showToast('Renamed', `Renamed to ${newName}`);
              } catch (err) {
                this.showToast('Error', err.message, 'error');
              }
            });
          }
        },
        {
          label: 'Delete',
          icon: '🗑️',
          danger: true,
          action: () => {
            this.showConfirmDialog('Delete Item', `Are you sure you want to delete "${item.node.name}"?`, async () => {
              try {
                await window.vfs.delete(item.node.id, true);
                this.renderDesktopIcons();
                this.showToast('Deleted', `Deleted ${item.node.name}`);
              } catch (err) {
                this.showToast('Delete Failed', err.message, 'error');
              }
            });
          }
        }
      );
    } else if (item.type === 'app') {
      const isPinned = window.settings.isPinned(item.appId);
      items.push({
        label: isPinned ? 'Unpin from taskbar' : 'Pin to taskbar',
        icon: '📌',
        action: () => {
          window.settings.togglePin(item.appId);
          window.taskbar?.updateRunningTasks();
        }
      });
    }

    this.showContextMenu(e.clientX, e.clientY, items);
  }

  // --- Notifications ---
  showToast(title, message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `mosaic-toast toast-${type}`;

    const iconMap = {
      info: 'ℹ️',
      success: '✓',
      warning: '⚠️',
      error: '✕'
    };

    toast.innerHTML = `
      <div class="toast-icon">${iconMap[type] || 'ℹ️'}</div>
      <div class="toast-body">
        <div class="toast-title">${this.escapeHtml(title)}</div>
        <div class="toast-desc">${this.escapeHtml(message)}</div>
      </div>
      <button class="toast-close">&times;</button>
    `;

    this.toastContainer.appendChild(toast);

    // Record notification in drawer
    this.notifications.unshift({
      id: 'notif_' + Date.now(),
      title,
      message,
      type,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
    if (this.notifications.length > 20) this.notifications.pop();
    this.updateNotificationDrawer();
    this.updateTrayBadge();

    const remove = () => {
      toast.classList.add('fade-out');
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    };

    toast.querySelector('.toast-close').addEventListener('click', remove);
    setTimeout(remove, 4500);
  }

  toggleNotificationDrawer() {
    const isVisible = this.notificationDrawer.style.display === 'flex';
    if (isVisible) {
      this.notificationDrawer.style.display = 'none';
    } else {
      window.taskbar?.closeAllPopups();
      this.notificationDrawer.style.display = 'flex';
      this.updateNotificationDrawer();
    }
  }

  updateNotificationDrawer() {
    const list = this.notificationDrawer.querySelector('.drawer-list');
    if (!list) return;

    if (this.notifications.length === 0) {
      list.innerHTML = `<div class="drawer-empty">No notifications</div>`;
      return;
    }

    list.innerHTML = this.notifications.map(n => `
      <div class="drawer-item item-${n.type}">
        <div class="drawer-item-header">
          <span class="drawer-item-title">${this.escapeHtml(n.title)}</span>
          <span class="drawer-item-time">${n.time}</span>
        </div>
        <div class="drawer-item-msg">${this.escapeHtml(n.message)}</div>
      </div>
    `).join('');
  }

  updateTrayBadge() {
    const badge = document.getElementById('tray-unread-badge');
    if (!badge) return;
    const count = this.notifications.length;
    if (count > 0) {
      badge.textContent = count > 9 ? '9+' : count;
      badge.style.display = 'block';
    } else {
      badge.style.display = 'none';
    }
  }

  // --- Modals & Dialogs ---
  showPromptDialog(title, promptText, defaultValue, onConfirm) {
    const overlay = document.createElement('div');
    overlay.className = 'mosaic-dialog-backdrop';

    overlay.innerHTML = `
      <div class="mosaic-dialog">
        <div class="mosaic-dialog-header">
          <span>${this.escapeHtml(title)}</span>
          <button class="dialog-close-btn">&times;</button>
        </div>
        <div class="mosaic-dialog-body">
          <p class="dialog-text">${this.escapeHtml(promptText)}</p>
          <input type="text" class="mosaic-input dialog-input" value="${this.escapeHtml(defaultValue || '')}" />
        </div>
        <div class="mosaic-dialog-footer">
          <button class="mosaic-btn btn-secondary dialog-cancel-btn">Cancel</button>
          <button class="mosaic-btn btn-primary dialog-ok-btn">OK</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    const input = overlay.querySelector('.dialog-input');
    input.focus();
    input.select();

    const close = () => {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    };

    const confirm = () => {
      const val = input.value.trim();
      close();
      if (typeof onConfirm === 'function') onConfirm(val);
    };

    overlay.querySelector('.dialog-ok-btn').addEventListener('click', confirm);
    overlay.querySelector('.dialog-cancel-btn').addEventListener('click', close);
    overlay.querySelector('.dialog-close-btn').addEventListener('click', close);

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') confirm();
      if (e.key === 'Escape') close();
    });
  }

  showConfirmDialog(title, message, onConfirm) {
    const overlay = document.createElement('div');
    overlay.className = 'mosaic-dialog-backdrop';

    overlay.innerHTML = `
      <div class="mosaic-dialog">
        <div class="mosaic-dialog-header">
          <span>${this.escapeHtml(title)}</span>
          <button class="dialog-close-btn">&times;</button>
        </div>
        <div class="mosaic-dialog-body">
          <p class="dialog-text">${this.escapeHtml(message)}</p>
        </div>
        <div class="mosaic-dialog-footer">
          <button class="mosaic-btn btn-secondary dialog-cancel-btn">Cancel</button>
          <button class="mosaic-btn btn-danger dialog-ok-btn">Confirm</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const close = () => {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    };

    const confirm = () => {
      close();
      if (typeof onConfirm === 'function') onConfirm();
    };

    overlay.querySelector('.dialog-ok-btn').addEventListener('click', confirm);
    overlay.querySelector('.dialog-cancel-btn').addEventListener('click', close);
    overlay.querySelector('.dialog-close-btn').addEventListener('click', close);

    overlay.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') confirm();
      if (e.key === 'Escape') close();
    });
  }

  showCustomModal(title, bodyHtml) {
    const overlay = document.createElement('div');
    overlay.className = 'mosaic-dialog-backdrop';

    overlay.innerHTML = `
      <div class="mosaic-dialog">
        <div class="mosaic-dialog-header">
          <span>${this.escapeHtml(title)}</span>
          <button class="dialog-close-btn">&times;</button>
        </div>
        <div class="mosaic-dialog-body">
          ${bodyHtml}
        </div>
        <div class="mosaic-dialog-footer">
          <button class="mosaic-btn btn-primary dialog-close-btn">Close</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const close = () => {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    };

    overlay.querySelectorAll('.dialog-close-btn').forEach(btn => btn.addEventListener('click', close));
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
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
    // Desktop right-click context menu
    this.desktopEl.addEventListener('contextmenu', (e) => {
      if (e.target.closest('.mosaic-window') ||
          e.target.closest('#mosaic-taskbar') ||
          e.target.closest('.desktop-icon')) {
        return;
      }
      e.preventDefault();
      this._showDesktopContextMenu(e);
    });

    // Dismiss context menu on click elsewhere
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.mosaic-context-menu')) {
        this.hideContextMenu();
      }
      if (!e.target.closest('.mosaic-notification-drawer') && !e.target.closest('.tray-btn-notifications')) {
        if (this.notificationDrawer.style.display === 'flex') {
          this.notificationDrawer.style.display = 'none';
        }
      }
    });

    // Global keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.hideContextMenu();
        window.taskbar?.closeAllPopups();
        if (this.notificationDrawer.style.display === 'flex') {
          this.notificationDrawer.style.display = 'none';
        }
      }

      // Delete key for selected desktop icons (only when not in input)
      if (e.key === 'Delete' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        if (this.selectedIconIds.size > 0) {
          const selectedVfs = Array.from(this.selectedIconIds).filter(id => id.startsWith('vfs-'));
          if (selectedVfs.length > 0) {
            this.showConfirmDialog('Delete Items', `Delete ${selectedVfs.length} item(s) from Desktop?`, async () => {
              for (const id of selectedVfs) {
                const nodeId = id.replace('vfs-', '');
                await window.vfs.delete(nodeId, true);
              }
              this.selectedIconIds.clear();
              this.renderDesktopIcons();
              this.showToast('Deleted', 'Desktop items removed');
            });
          }
        }
      }
    });
  }
}

// Global singleton instance
window.desktop = new DesktopShell();
