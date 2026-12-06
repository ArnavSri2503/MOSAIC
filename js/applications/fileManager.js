/**
 * MOSAIC File Manager Application
 * Simulated file explorer with navigation, breadcrumbs, search,
 * grid/list views, sort, cut/copy/paste, and file operations.
 */

class FileManagerApp {
  constructor(windowInstance, args = {}) {
    this.win = windowInstance;
    this.currentPath = args.path || '/Desktop';
    this.history = [this.currentPath];
    this.historyIndex = 0;
    this.viewMode = 'grid'; // 'grid' | 'list'
    this.sortBy = 'name'; // 'name' | 'type' | 'size' | 'modified'
    this.sortAsc = true;
    this.searchQuery = '';
    this.selectedIds = new Set();
    this.clipboard = null; // { action: 'cut' | 'copy', nodeIds: string[] }

    this.unsubVfs = null;
  }

  init() {
    this.win.setTitle('File Manager');
    this.render();
    this.bindEvents();

    // Listen to filesystem changes (e.g. from Terminal or Text Editor)
    this.unsubVfs = window.vfs.on('change', () => {
      this.refreshCurrentFolder();
    });
  }

  destroy() {
    if (this.unsubVfs) {
      this.unsubVfs();
      this.unsubVfs = null;
    }
  }

  render() {
    const body = this.win.getBody();
    body.innerHTML = `
      <div class="file-manager-root">
        <!-- Toolbar -->
        <div class="fm-toolbar">
          <div class="fm-nav-controls">
            <button class="fm-btn fm-btn-back" title="Back" ${this.historyIndex <= 0 ? 'disabled' : ''}>
              <svg viewBox="0 0 16 16" width="14" height="14"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>
            </button>
            <button class="fm-btn fm-btn-forward" title="Forward" ${this.historyIndex >= this.history.length - 1 ? 'disabled' : ''}>
              <svg viewBox="0 0 16 16" width="14" height="14"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>
            </button>
            <button class="fm-btn fm-btn-up" title="Up One Level">
              <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3 10l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>
            </button>
            <button class="fm-btn fm-btn-refresh" title="Refresh">
              <svg viewBox="0 0 16 16" width="14" height="14"><path d="M13.5 8a5.5 5.5 0 11-1.6-3.9L14 2m0 0v4h-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
            </button>
          </div>

          <!-- Breadcrumb Bar -->
          <div class="fm-breadcrumb-container">
            <div class="fm-breadcrumbs"></div>
            <input type="text" class="fm-path-input" style="display:none;" />
          </div>

          <!-- Search Bar -->
          <div class="fm-search-container">
            <svg class="fm-search-icon" viewBox="0 0 16 16" width="12" height="12"><path d="M7 2a5 5 0 103.5 8.5l3.5 3.5 1-1-3.5-3.5A5 5 0 007 2zm0 2a3 3 0 110 6 3 3 0 010-6z" fill="currentColor"/></svg>
            <input type="text" class="fm-search-input" placeholder="Search files..." value="${this.escapeHtml(this.searchQuery)}" />
            ${this.searchQuery ? '<button class="fm-clear-search">&times;</button>' : ''}
          </div>

          <!-- View and Action buttons -->
          <div class="fm-actions">
            <button class="fm-btn fm-btn-new-folder" title="New Folder">
              <svg viewBox="0 0 16 16" width="14" height="14"><path d="M1 3.5A1.5 1.5 0 012.5 2h3.879a1.5 1.5 0 011.06.44l1.122 1.12A1.5 1.5 0 009.62 4H13.5A1.5 1.5 0 0115 5.5v7a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 011 12.5v-9z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 8v4M6 10h4" stroke="currentColor" stroke-width="1.3"/></svg>
              <span>Folder</span>
            </button>
            <button class="fm-btn fm-btn-new-file" title="New Text File">
              <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3 2h7l4 4v8H3z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M10 2v4h4M8 7v4M6 9h4" stroke="currentColor" stroke-width="1.3"/></svg>
              <span>File</span>
            </button>
            <label class="fm-btn fm-btn-import" title="Import Image or File from Computer">
              <svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 2v9M4 6l4-4 4 4M2 13h12" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>
              <span>Import</span>
              <input type="file" class="fm-import-input" style="display:none;" />
            </label>
            <div class="fm-view-toggles">
              <button class="fm-btn fm-btn-view-grid ${this.viewMode === 'grid' ? 'active' : ''}" title="Grid View">
                <svg viewBox="0 0 16 16" width="13" height="13"><rect x="2" y="2" width="4.5" height="4.5" rx="1" fill="currentColor"/><rect x="9.5" y="2" width="4.5" height="4.5" rx="1" fill="currentColor"/><rect x="2" y="9.5" width="4.5" height="4.5" rx="1" fill="currentColor"/><rect x="9.5" y="9.5" width="4.5" height="4.5" rx="1" fill="currentColor"/></svg>
              </button>
              <button class="fm-btn fm-btn-view-list ${this.viewMode === 'list' ? 'active' : ''}" title="List View">
                <svg viewBox="0 0 16 16" width="13" height="13"><path d="M2 3.5h12M2 8h12M2 12.5h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
              </button>
            </div>
          </div>
        </div>

        <!-- Main Body: Sidebar + File List -->
        <div class="fm-layout">
          <div class="fm-sidebar">
            <div class="fm-sidebar-group">
              <div class="fm-sidebar-heading">Favorites</div>
              <div class="fm-sidebar-item" data-path="/Desktop">
                <span class="fm-side-icon">🖥️</span>
                <span>Desktop</span>
              </div>
              <div class="fm-sidebar-item" data-path="/Documents">
                <span class="fm-side-icon">📄</span>
                <span>Documents</span>
              </div>
              <div class="fm-sidebar-item" data-path="/Pictures">
                <span class="fm-side-icon">🖼️</span>
                <span>Pictures</span>
              </div>
              <div class="fm-sidebar-item" data-path="/Downloads">
                <span class="fm-side-icon">📥</span>
                <span>Downloads</span>
              </div>
            </div>

            <div class="fm-sidebar-group">
              <div class="fm-sidebar-heading">System</div>
              <div class="fm-sidebar-item" data-path="/">
                <span class="fm-side-icon">💽</span>
                <span>Root (/)</span>
              </div>
              <div class="fm-sidebar-item" data-path="/System">
                <span class="fm-side-icon">⚙️</span>
                <span>System</span>
              </div>
            </div>
          </div>

          <div class="fm-content-pane">
            <div class="fm-sort-bar">
              <div class="fm-col-header col-name" data-sort="name">Name <span class="sort-indicator"></span></div>
              <div class="fm-col-header col-type" data-sort="type">Type <span class="sort-indicator"></span></div>
              <div class="fm-col-header col-size" data-sort="size">Size <span class="sort-indicator"></span></div>
              <div class="fm-col-header col-date" data-sort="modified">Modified <span class="sort-indicator"></span></div>
            </div>
            <div class="fm-items-container ${this.viewMode}-view"></div>
          </div>
        </div>

        <!-- Status Bar -->
        <div class="fm-statusbar">
          <span class="fm-status-count">0 items</span>
          <span class="fm-status-selected"></span>
          <span class="fm-status-free">MOSAIC Storage: Persistent</span>
        </div>
      </div>
    `;

    this.renderBreadcrumbs();
    this.refreshCurrentFolder();
  }

  renderBreadcrumbs() {
    const container = this.win.getBody().querySelector('.fm-breadcrumbs');
    if (!container) return;

    const parts = this.currentPath.split('/').filter(Boolean);
    let html = `<span class="fm-crumb" data-path="/">Root</span>`;
    let accum = '';

    for (let i = 0; i < parts.length; i++) {
      accum += '/' + parts[i];
      html += `<span class="fm-crumb-sep">/</span><span class="fm-crumb" data-path="${accum}">${this.escapeHtml(parts[i])}</span>`;
    }

    container.innerHTML = html;
  }

  refreshCurrentFolder() {
    const body = this.win.getBody();
    const container = body.querySelector('.fm-items-container');
    const statusCount = body.querySelector('.fm-status-count');
    const statusSelected = body.querySelector('.fm-status-selected');
    if (!container) return;

    let items = [];
    if (this.searchQuery.trim()) {
      // Search recursively from current folder or root
      const currNode = window.vfs.getNodeByPath(this.currentPath) || window.vfs.getNodeById('root');
      const matches = window.vfs.search(this.searchQuery, currNode.id);
      items = matches.map(m => m.node);
    } else {
      const currNode = window.vfs.getNodeByPath(this.currentPath);
      if (!currNode) {
        this.navigateTo('/Desktop');
        return;
      }
      items = window.vfs.getChildren(currNode.id);
    }

    // Sort items
    items.sort((a, b) => {
      // Folders always before files
      if (a.type !== b.type) {
        return a.type === 'directory' ? -1 : 1;
      }

      let cmp = 0;
      switch (this.sortBy) {
        case 'name':
          cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
          break;
        case 'type':
          const extA = a.type === 'directory' ? 'folder' : (a.name.split('.').pop() || '');
          const extB = b.type === 'directory' ? 'folder' : (b.name.split('.').pop() || '');
          cmp = extA.localeCompare(extB);
          break;
        case 'size':
          cmp = (a.size || 0) - (b.size || 0);
          break;
        case 'modified':
          cmp = (a.updatedAt || 0) - (b.updatedAt || 0);
          break;
      }
      return this.sortAsc ? cmp : -cmp;
    });

    if (items.length === 0) {
      container.innerHTML = `
        <div class="fm-empty-state">
          <div class="fm-empty-icon">📁</div>
          <div class="fm-empty-text">${this.searchQuery ? 'No matching files found' : 'This folder is empty'}</div>
        </div>
      `;
    } else {
      container.innerHTML = items.map(item => this._renderItemHTML(item)).join('');
    }

    // Update Status Bar
    if (statusCount) {
      statusCount.textContent = `${items.length} item${items.length !== 1 ? 's' : ''}`;
    }
    if (statusSelected) {
      const selCount = this.selectedIds.size;
      statusSelected.textContent = selCount > 0 ? `${selCount} selected` : '';
    }

    // Update Sidebar active item
    const sideItems = body.querySelectorAll('.fm-sidebar-item');
    sideItems.forEach(el => {
      el.classList.toggle('active', el.dataset.path === this.currentPath);
    });

    // Update Sort Headers
    const headers = body.querySelectorAll('.fm-col-header');
    headers.forEach(h => {
      const field = h.dataset.sort;
      const indicator = h.querySelector('.sort-indicator');
      if (field === this.sortBy) {
        h.classList.add('active');
        indicator.textContent = this.sortAsc ? ' ↑' : ' ↓';
      } else {
        h.classList.remove('active');
        indicator.textContent = '';
      }
    });

    this.renderBreadcrumbs();
    this._attachItemEvents();
  }

  _renderItemHTML(item) {
    const isSelected = this.selectedIds.has(item.id);
    const icon = this._getItemIcon(item);
    const ext = item.type === 'directory' ? 'Folder' : (item.name.split('.').pop().toUpperCase() || 'FILE');
    const sizeStr = item.type === 'directory' ? '--' : this._formatBytes(item.size);
    const dateStr = this._formatDate(item.updatedAt);

    return `
      <div class="fm-item ${isSelected ? 'selected' : ''}" data-id="${item.id}" data-type="${item.type}" draggable="true">
        <div class="fm-item-icon">${icon}</div>
        <div class="fm-item-info">
          <div class="fm-item-name" title="${this.escapeHtml(item.name)}">${this.escapeHtml(item.name)}</div>
          <div class="fm-item-type">${ext}</div>
          <div class="fm-item-size">${sizeStr}</div>
          <div class="fm-item-date">${dateStr}</div>
        </div>
      </div>
    `;
  }

  _getItemIcon(item) {
    if (item.type === 'directory') {
      return `<svg class="vfs-icon vfs-icon-folder" viewBox="0 0 24 24" width="36" height="36"><path d="M2 6a2 2 0 012-2h4.5a2 2 0 011.6.8L12 7h8a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" fill="#f59e0b"/></svg>`;
    }

    const ext = item.name.split('.').pop().toLowerCase();
    switch (ext) {
      case 'md':
        return `<svg class="vfs-icon vfs-icon-md" viewBox="0 0 24 24" width="36" height="36"><path d="M4 3h16a2 2 0 012 2v14a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2z" fill="#3b82f6"/><path d="M6 15V9h2.5l2 3 2-3H15v6h-2v-3.5L11.5 13h-1L9 11.5V15H6zm11-1.5l2-2h-1.5V9h-1v2.5H15l2 2z" fill="#ffffff"/></svg>`;
      case 'json':
        return `<svg class="vfs-icon vfs-icon-json" viewBox="0 0 24 24" width="36" height="36"><path d="M4 3h16a2 2 0 012 2v14a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2z" fill="#10b981"/><text x="12" y="15" text-anchor="middle" font-size="7" font-weight="bold" fill="#ffffff">{ ; }</text></svg>`;
      case 'svg':
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'gif':
        return `<svg class="vfs-icon vfs-icon-img" viewBox="0 0 24 24" width="36" height="36"><path d="M4 3h16a2 2 0 012 2v14a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2z" fill="#8b5cf6"/><circle cx="8.5" cy="8.5" r="1.5" fill="#ffffff"/><path d="M20 15l-5-5-8 8h13z" fill="#ffffff" opacity="0.8"/></svg>`;
      default:
        return `<svg class="vfs-icon vfs-icon-txt" viewBox="0 0 24 24" width="36" height="36"><path d="M5 3h10l5 5v13a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z" fill="#64748b"/><path d="M15 3v5h5M8 12h8M8 16h6" stroke="#ffffff" stroke-width="1.5"/></svg>`;
    }
  }

  _formatBytes(bytes) {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  _formatDate(ts) {
    if (!ts) return '--';
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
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

  navigateTo(path, addToHistory = true) {
    const node = window.vfs.getNodeByPath(path);
    if (!node || node.type !== 'directory') {
      window.desktop?.showToast('Error', `Path not found or not a directory: ${path}`, 'error');
      return;
    }

    this.currentPath = window.vfs.getPath(node);
    this.selectedIds.clear();
    this.searchQuery = '';

    if (addToHistory) {
      if (this.historyIndex < this.history.length - 1) {
        this.history = this.history.slice(0, this.historyIndex + 1);
      }
      this.history.push(this.currentPath);
      this.historyIndex = this.history.length - 1;
    }

    const body = this.win.getBody();
    const btnBack = body.querySelector('.fm-btn-back');
    const btnFwd = body.querySelector('.fm-btn-forward');
    if (btnBack) btnBack.disabled = this.historyIndex <= 0;
    if (btnFwd) btnFwd.disabled = this.historyIndex >= this.history.length - 1;

    const searchInput = body.querySelector('.fm-search-input');
    if (searchInput) searchInput.value = '';

    this.refreshCurrentFolder();
  }

  navigateUp() {
    if (this.currentPath === '/') return;
    const parentPath = this.currentPath.substring(0, this.currentPath.lastIndexOf('/')) || '/';
    this.navigateTo(parentPath);
  }

  _attachItemEvents() {
    const body = this.win.getBody();
    const items = body.querySelectorAll('.fm-item');

    items.forEach(el => {
      const id = el.dataset.id;
      const type = el.dataset.type;

      // Selection click
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (e.ctrlKey || e.metaKey) {
          if (this.selectedIds.has(id)) {
            this.selectedIds.delete(id);
            el.classList.remove('selected');
          } else {
            this.selectedIds.add(id);
            el.classList.add('selected');
          }
        } else {
          this.selectedIds.clear();
          items.forEach(i => i.classList.remove('selected'));
          this.selectedIds.add(id);
          el.classList.add('selected');
        }

        const statusSelected = body.querySelector('.fm-status-selected');
        if (statusSelected) {
          statusSelected.textContent = this.selectedIds.size > 0 ? `${this.selectedIds.size} selected` : '';
        }
      });

      // Double-click to open
      el.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        this.openItem(id);
      });

      // Context menu
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!this.selectedIds.has(id)) {
          this.selectedIds.clear();
          items.forEach(i => i.classList.remove('selected'));
          this.selectedIds.add(id);
          el.classList.add('selected');
        }
        this._showItemContextMenu(e, id);
      });

      // Drag and drop support
      el.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', id);
        e.dataTransfer.effectAllowed = 'move';
      });

      if (type === 'directory') {
        el.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          el.classList.add('drag-hover');
        });

        el.addEventListener('dragleave', () => {
          el.classList.remove('drag-hover');
        });

        el.addEventListener('drop', async (e) => {
          e.preventDefault();
          el.classList.remove('drag-hover');
          const draggedId = e.dataTransfer.getData('text/plain');
          if (draggedId && draggedId !== id) {
            try {
              await window.vfs.move(draggedId, id);
              window.desktop?.showToast('File Moved', 'Item moved successfully');
            } catch (err) {
              window.desktop?.showToast('Error Moving', err.message, 'error');
            }
          }
        });
      }
    });

    // Content Pane Background Click (Deselect & Background Context Menu)
    const contentPane = body.querySelector('.fm-content-pane');
    contentPane.addEventListener('click', (e) => {
      if (!e.target.closest('.fm-item')) {
        this.selectedIds.clear();
        items.forEach(i => i.classList.remove('selected'));
        const statusSelected = body.querySelector('.fm-status-selected');
        if (statusSelected) statusSelected.textContent = '';
      }
    });

    contentPane.addEventListener('contextmenu', (e) => {
      if (!e.target.closest('.fm-item')) {
        e.preventDefault();
        this._showPaneContextMenu(e);
      }
    });
  }

  openItem(id) {
    const node = window.vfs.getNodeById(id);
    if (!node) return;

    if (node.type === 'directory') {
      const fullPath = window.vfs.getPath(node);
      this.navigateTo(fullPath);
    } else {
      // Check if image
      if (node.mimeType && node.mimeType.startsWith('image/')) {
        this._openImageModal(node);
      } else {
        // Open in Text Editor
        const path = window.vfs.getPath(node);
        window.appManager?.launch('textEditor', { path });
      }
    }
  }

  _openImageModal(node) {
    const overlay = document.createElement('div');
    overlay.className = 'mosaic-dialog-backdrop';

    let imgSrc = '';
    if (node.content.startsWith('data:image/') || node.content.startsWith('<svg')) {
      if (node.content.startsWith('<svg')) {
        imgSrc = 'data:image/svg+xml;utf8,' + encodeURIComponent(node.content);
      } else {
        imgSrc = node.content;
      }
    } else {
      imgSrc = 'data:' + node.mimeType + ';base64,' + btoa(node.content);
    }

    overlay.innerHTML = `
      <div class="mosaic-dialog image-preview-dialog">
        <div class="mosaic-dialog-header">
          <span>${this.escapeHtml(node.name)}</span>
          <button class="dialog-close-btn">&times;</button>
        </div>
        <div class="mosaic-dialog-body" style="text-align:center; padding: 20px;">
          <img src="${imgSrc}" style="max-width:100%; max-height:400px; border-radius: 6px; box-shadow: 0 4px 12px rgba(0,0,0,0.3);" />
          <div style="margin-top: 10px; font-size: 12px; opacity: 0.8;">Size: ${this._formatBytes(node.size)}</div>
        </div>
        <div class="mosaic-dialog-footer">
          <button class="mosaic-btn btn-primary dialog-done-btn">Close</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const close = () => {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    };

    overlay.querySelector('.dialog-close-btn').addEventListener('click', close);
    overlay.querySelector('.dialog-done-btn').addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
  }

  _showItemContextMenu(e, id) {
    const node = window.vfs.getNodeById(id);
    if (!node) return;

    const menuItems = [
      {
        label: 'Open',
        icon: '📂',
        action: () => this.openItem(id)
      },
      {
        label: 'Cut',
        icon: '✂️',
        action: () => {
          this.clipboard = { action: 'cut', nodeIds: Array.from(this.selectedIds) };
          window.desktop?.showToast('Clipboard', `Cut ${this.selectedIds.size} item(s)`);
        }
      },
      {
        label: 'Copy',
        icon: '📋',
        action: () => {
          this.clipboard = { action: 'copy', nodeIds: Array.from(this.selectedIds) };
          window.desktop?.showToast('Clipboard', `Copied ${this.selectedIds.size} item(s)`);
        }
      },
      { separator: true },
      {
        label: 'Rename',
        icon: '✏️',
        action: () => this.promptRename(id)
      },
      {
        label: 'Delete',
        icon: '🗑️',
        danger: true,
        action: () => this.confirmDelete(Array.from(this.selectedIds))
      },
      { separator: true },
      {
        label: 'Download / Export',
        icon: '💾',
        action: () => this.downloadFile(id)
      },
      {
        label: 'Properties',
        icon: 'ℹ️',
        action: () => this.showProperties(id)
      }
    ];

    window.desktop?.showContextMenu(e.clientX, e.clientY, menuItems);
  }

  _showPaneContextMenu(e) {
    const currNode = window.vfs.getNodeByPath(this.currentPath);
    const hasClipboard = this.clipboard && this.clipboard.nodeIds.length > 0;

    const menuItems = [
      {
        label: 'New Folder',
        icon: '📁',
        action: () => this.promptNewFolder()
      },
      {
        label: 'New Text File',
        icon: '📄',
        action: () => this.promptNewFile()
      },
      { separator: true },
      {
        label: 'Paste',
        icon: '📋',
        disabled: !hasClipboard,
        action: () => this.executePaste()
      },
      { separator: true },
      {
        label: 'Refresh',
        icon: '🔄',
        action: () => this.refreshCurrentFolder()
      }
    ];

    window.desktop?.showContextMenu(e.clientX, e.clientY, menuItems);
  }

  async executePaste() {
    if (!this.clipboard || !this.clipboard.nodeIds.length) return;
    const currNode = window.vfs.getNodeByPath(this.currentPath);
    if (!currNode) return;

    try {
      for (const id of this.clipboard.nodeIds) {
        if (this.clipboard.action === 'cut') {
          await window.vfs.move(id, currNode.id);
        } else {
          await window.vfs.copy(id, currNode.id);
        }
      }
      if (this.clipboard.action === 'cut') {
        this.clipboard = null;
      }
      this.refreshCurrentFolder();
      window.desktop?.showToast('File Manager', 'Items pasted successfully');
    } catch (err) {
      window.desktop?.showToast('Paste Error', err.message, 'error');
    }
  }

  promptRename(id) {
    const node = window.vfs.getNodeById(id);
    if (!node) return;

    window.desktop?.showPromptDialog('Rename Item', 'Enter new name:', node.name, async (newName) => {
      if (!newName || newName === node.name) return;
      try {
        await window.vfs.rename(id, newName);
        this.refreshCurrentFolder();
        window.desktop?.showToast('Renamed', `Renamed to ${newName}`);
      } catch (err) {
        window.desktop?.showToast('Rename Failed', err.message, 'error');
      }
    });
  }

  promptNewFolder() {
    window.desktop?.showPromptDialog('New Folder', 'Enter folder name:', 'New Folder', async (name) => {
      if (!name) return;
      try {
        const curr = window.vfs.getNodeByPath(this.currentPath);
        await window.vfs.createDirectory(curr.id, name);
        this.refreshCurrentFolder();
        window.desktop?.showToast('Folder Created', `Folder "${name}" created`);
      } catch (err) {
        window.desktop?.showToast('Failed to create folder', err.message, 'error');
      }
    });
  }

  promptNewFile() {
    window.desktop?.showPromptDialog('New Text File', 'Enter file name:', 'New Document.txt', async (name) => {
      if (!name) return;
      try {
        const curr = window.vfs.getNodeByPath(this.currentPath);
        await window.vfs.createFile(curr.id, name, '');
        this.refreshCurrentFolder();
        window.desktop?.showToast('File Created', `File "${name}" created`);
      } catch (err) {
        window.desktop?.showToast('Failed to create file', err.message, 'error');
      }
    });
  }

  confirmDelete(ids) {
    if (!ids || ids.length === 0) return;
    const msg = ids.length === 1
      ? `Are you sure you want to delete "${window.vfs.getNodeById(ids[0])?.name}"?`
      : `Are you sure you want to delete ${ids.length} items?`;

    window.desktop?.showConfirmDialog('Delete Confirmation', msg, async () => {
      try {
        for (const id of ids) {
          await window.vfs.delete(id, true);
        }
        this.selectedIds.clear();
        this.refreshCurrentFolder();
        window.desktop?.showToast('Deleted', 'Items deleted successfully');
      } catch (err) {
        window.desktop?.showToast('Delete Failed', err.message, 'error');
      }
    });
  }

  downloadFile(id) {
    const node = window.vfs.getNodeById(id);
    if (!node || node.type !== 'file') return;

    const blob = new Blob([node.content], { type: node.mimeType || 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = node.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    window.desktop?.showToast('Download', `Exported ${node.name}`);
  }

  showProperties(id) {
    const node = window.vfs.getNodeById(id);
    if (!node) return;

    const path = window.vfs.getPath(node);
    const dateCreated = new Date(node.createdAt).toLocaleString();
    const dateModified = new Date(node.updatedAt).toLocaleString();
    const size = node.type === 'directory' ? '--' : this._formatBytes(node.size);

    const bodyHtml = `
      <div class="properties-box">
        <div class="prop-row"><strong>Name:</strong> <span>${this.escapeHtml(node.name)}</span></div>
        <div class="prop-row"><strong>Type:</strong> <span>${node.type === 'directory' ? 'File Folder' : node.mimeType}</span></div>
        <div class="prop-row"><strong>Location:</strong> <span>${this.escapeHtml(path)}</span></div>
        <div class="prop-row"><strong>Size:</strong> <span>${size}</span></div>
        <div class="prop-row"><strong>Created:</strong> <span>${dateCreated}</span></div>
        <div class="prop-row"><strong>Modified:</strong> <span>${dateModified}</span></div>
      </div>
    `;

    window.desktop?.showCustomModal('Properties: ' + node.name, bodyHtml);
  }

  bindEvents() {
    const body = this.win.getBody();

    // Navigation buttons
    body.querySelector('.fm-btn-back')?.addEventListener('click', () => {
      if (this.historyIndex > 0) {
        this.historyIndex--;
        this.navigateTo(this.history[this.historyIndex], false);
      }
    });

    body.querySelector('.fm-btn-forward')?.addEventListener('click', () => {
      if (this.historyIndex < this.history.length - 1) {
        this.historyIndex++;
        this.navigateTo(this.history[this.historyIndex], false);
      }
    });

    body.querySelector('.fm-btn-up')?.addEventListener('click', () => {
      this.navigateUp();
    });

    body.querySelector('.fm-btn-refresh')?.addEventListener('click', () => {
      this.refreshCurrentFolder();
    });

    // Breadcrumb clicks
    const crumbContainer = body.querySelector('.fm-breadcrumb-container');
    crumbContainer?.addEventListener('click', (e) => {
      const crumb = e.target.closest('.fm-crumb');
      if (crumb) {
        this.navigateTo(crumb.dataset.path);
      }
    });

    // Double click breadcrumb to edit path directly
    crumbContainer?.addEventListener('dblclick', () => {
      const crumbs = body.querySelector('.fm-breadcrumbs');
      const input = body.querySelector('.fm-path-input');
      if (crumbs && input) {
        crumbs.style.display = 'none';
        input.style.display = 'block';
        input.value = this.currentPath;
        input.focus();
        input.select();
      }
    });

    const pathInput = body.querySelector('.fm-path-input');
    pathInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const p = pathInput.value.trim();
        pathInput.style.display = 'none';
        const crumbs = body.querySelector('.fm-breadcrumbs');
        if (crumbs) crumbs.style.display = 'flex';
        this.navigateTo(p);
      } else if (e.key === 'Escape') {
        pathInput.style.display = 'none';
        const crumbs = body.querySelector('.fm-breadcrumbs');
        if (crumbs) crumbs.style.display = 'flex';
      }
    });

    pathInput?.addEventListener('blur', () => {
      pathInput.style.display = 'none';
      const crumbs = body.querySelector('.fm-breadcrumbs');
      if (crumbs) crumbs.style.display = 'flex';
    });

    // Search bar
    const searchInput = body.querySelector('.fm-search-input');
    searchInput?.addEventListener('input', (e) => {
      this.searchQuery = e.target.value;
      this.refreshCurrentFolder();
    });

    // New Folder / File buttons
    body.querySelector('.fm-btn-new-folder')?.addEventListener('click', () => this.promptNewFolder());
    body.querySelector('.fm-btn-new-file')?.addEventListener('click', () => this.promptNewFile());

    // Import from Computer
    const importInput = body.querySelector('.fm-import-input');
    importInput?.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const curr = window.vfs.getNodeByPath(this.currentPath);
      const isImg = file.type.startsWith('image/');

      const reader = new FileReader();
      if (isImg) {
        reader.readAsDataURL(file);
        reader.onload = async () => {
          try {
            await window.vfs.createFile(curr.id, file.name, reader.result, file.type);
            this.refreshCurrentFolder();
            window.desktop?.showToast('Imported', `Image "${file.name}" imported.`);
          } catch (err) {
            window.desktop?.showToast('Import Failed', err.message, 'error');
          }
        };
      } else {
        reader.readAsText(file);
        reader.onload = async () => {
          try {
            await window.vfs.createFile(curr.id, file.name, reader.result, file.type || 'text/plain');
            this.refreshCurrentFolder();
            window.desktop?.showToast('Imported', `File "${file.name}" imported.`);
          } catch (err) {
            window.desktop?.showToast('Import Failed', err.message, 'error');
          }
        };
      }
      importInput.value = '';
    });

    // View mode toggles
    const btnGrid = body.querySelector('.fm-btn-view-grid');
    const btnList = body.querySelector('.fm-btn-view-list');
    btnGrid?.addEventListener('click', () => {
      this.viewMode = 'grid';
      btnGrid.classList.add('active');
      btnList.classList.remove('active');
      const container = body.querySelector('.fm-items-container');
      container.className = 'fm-items-container grid-view';
    });
    btnList?.addEventListener('click', () => {
      this.viewMode = 'list';
      btnList.classList.add('active');
      btnGrid.classList.remove('active');
      const container = body.querySelector('.fm-items-container');
      container.className = 'fm-items-container list-view';
    });

    // Sidebar items
    const sideItems = body.querySelectorAll('.fm-sidebar-item');
    sideItems.forEach(item => {
      item.addEventListener('click', () => {
        this.navigateTo(item.dataset.path);
      });
    });

    // Sort column headers
    const headers = body.querySelectorAll('.fm-col-header');
    headers.forEach(h => {
      h.addEventListener('click', () => {
        const field = h.dataset.sort;
        if (this.sortBy === field) {
          this.sortAsc = !this.sortAsc;
        } else {
          this.sortBy = field;
          this.sortAsc = true;
        }
        this.refreshCurrentFolder();
      });
    });

    // Keyboard Shortcuts inside window
    body.addEventListener('keydown', (e) => {
      // Don't trigger if inside text input
      if (e.target.tagName === 'INPUT') return;

      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        this.promptNewFolder();
      } else if (e.key === 'Delete') {
        e.preventDefault();
        this.confirmDelete(Array.from(this.selectedIds));
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        this.navigateUp();
      }
    });
  }
}

window.FileManagerApp = FileManagerApp;
