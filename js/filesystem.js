/**
 * MOSAIC Virtual File System (VFS)
 * Provides an in-memory cached, IndexedDB-persisted hierarchical file system.
 */

class VirtualFileSystem {
  constructor() {
    this.dbName = 'MOSAIC_VFS_DB';
    this.dbVersion = 1;
    this.storeName = 'nodes';
    this.db = null;
    this.nodes = new Map(); // id -> node
    this.listeners = new Map(); // event -> Set of callbacks
    this.initialized = false;
  }

  // --- Event Handling ---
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
        } catch (err) {
          console.error(`Error in VFS listener for ${event}:`, err);
        }
      }
    }
  }

  // --- IndexedDB Operations ---
  async init() {
    if (this.initialized) return;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          const store = db.createObjectStore(this.storeName, { keyPath: 'id' });
          store.createIndex('parentId', 'parentId', { unique: false });
          store.createIndex('name', 'name', { unique: false });
        }
      };

      request.onsuccess = async (e) => {
        this.db = e.target.result;
        try {
          await this._loadAllNodes();
          if (this.nodes.size === 0) {
            await this._seedInitialFileSystem();
          }
          this.initialized = true;
          this.emit('ready', null);
          resolve();
        } catch (err) {
          reject(err);
        }
      };

      request.onerror = (e) => {
        console.error('Failed to open IndexedDB for VFS:', e.target.error);
        reject(e.target.error);
      };
    });
  }

  async _loadAllNodes() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.storeName, 'readonly');
      const store = tx.objectStore(this.storeName);
      const request = store.getAll();

      request.onsuccess = () => {
        this.nodes.clear();
        for (const node of request.result) {
          this.nodes.set(node.id, node);
        }
        resolve();
      };

      request.onerror = () => reject(request.error);
    });
  }

  async _saveNode(node) {
    this.nodes.set(node.id, node);
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);
      const req = store.put(node);
      req.onsuccess = () => resolve(node);
      req.onerror = () => reject(req.error);
    });
  }

  async _deleteNodeFromDB(id) {
    this.nodes.delete(id);
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  // --- Seed Initial Structure ---
  async _seedInitialFileSystem() {
    const now = Date.now();

    const root = {
      id: 'root',
      parentId: null,
      name: '',
      type: 'directory',
      createdAt: now,
      updatedAt: now
    };
    await this._saveNode(root);

    const defaultDirs = [
      { id: 'dir-desktop', parentId: 'root', name: 'Desktop' },
      { id: 'dir-documents', parentId: 'root', name: 'Documents' },
      { id: 'dir-pictures', parentId: 'root', name: 'Pictures' },
      { id: 'dir-downloads', parentId: 'root', name: 'Downloads' },
      { id: 'dir-system', parentId: 'root', name: 'System' }
    ];

    for (const d of defaultDirs) {
      await this._saveNode({
        id: d.id,
        parentId: d.parentId,
        name: d.name,
        type: 'directory',
        createdAt: now,
        updatedAt: now
      });
    }

    const welcomeMarkdown = `# Welcome to MOSAIC Desktop

MOSAIC is a self-contained miniature desktop environment built natively for the web.

## Key Features
- **Window Management**: Drag, resize in 8 directions, edge-snapping (drag to left/right screen edges), minimize, and maximize.
- **File Manager**: Explore, create, rename, delete, copy/cut/paste, and search files across your virtual file system.
- **Text Editor**: Multi-tab code & notes editor with markdown/JSON syntax highlighting, unsaved indicators, and word counts.
- **Terminal**: Simulated shell directly connected to this file system (\`ls\`, \`cd\`, \`cat\`, \`mkdir\`, \`touch\`, \`rm\`, \`echo\`, \`tree\`).
- **Calculator**: Functional desktop calculator with keyboard input support and history.
- **Settings**: Switch themes (Dark/Light), choose wallpapers, customize taskbar placement, and manage display scaling.

## Keyboard Shortcuts
- **Alt + Tab**: Fast window switcher.
- **Escape**: Close open menus, launcher, and modal dialogues.
- **Ctrl + S**: Save active document in the Text Editor.
- **Ctrl + Shift + N**: Create new folder in File Manager.
- **Delete**: Delete selected file or desktop icon.

*Enjoy exploring MOSAIC!*`;

    const systemInfoText = `MOSAIC Operating Environment
Version: 1.0.0 (Release)
Architecture: Web Platform (HTML5 / Vanilla JS / CSS3)
Storage Engine: IndexedDB Virtual File System
Theme Engine: Adaptive CSS Variables
Author: Built with Antigravity
Status: System Online and Ready.`;

    const projectRoadmapMd = `# MOSAIC Project Roadmap

## Phase 1: Core Shell
- [x] Window Manager with edge snapping and stacking
- [x] Desktop shell with movable icons and context menus
- [x] Taskbar with Start menu, pinned apps, and system tray

## Phase 2: Built-in Suite
- [x] Virtual File System with full persistence
- [x] File Manager with List/Grid views and breadcrumb navigation
- [x] Multi-tab Text Editor with syntax highlighting
- [x] Simulated UNIX Terminal with live file-system sync
- [x] Calculator with full keyboard support and calculation history
- [x] System Settings with Dark/Light themes and wallpapers

## Phase 3: Extensibility
- [ ] Audio/Music Player app
- [ ] Paint / Image Drawing tool
- [ ] Network socket sandbox`;

    const sampleJson = JSON.stringify({
      system: "MOSAIC",
      version: "1.0.0",
      theme: "dark",
      features: [
        "virtual-filesystem",
        "window-manager",
        "terminal-sync",
        "multi-tab-editor"
      ],
      user: {
        username: "user",
        homeDirectory: "/Desktop",
        permissions: "read-write"
      }
    }, null, 2);

    const mosaicLogoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <rect width="100" height="100" rx="20" fill="#1e222b"/>
  <rect x="20" y="20" width="26" height="26" rx="6" fill="#3b82f6"/>
  <rect x="54" y="20" width="26" height="26" rx="6" fill="#10b981"/>
  <rect x="20" y="54" width="26" height="26" rx="6" fill="#f59e0b"/>
  <rect x="54" y="54" width="26" height="26" rx="6" fill="#8b5cf6"/>
</svg>`;

    const seedFiles = [
      { parentId: 'dir-desktop', name: 'Welcome.md', content: welcomeMarkdown, mimeType: 'text/markdown' },
      { parentId: 'dir-desktop', name: 'System Info.txt', content: systemInfoText, mimeType: 'text/plain' },
      { parentId: 'dir-documents', name: 'Project Roadmap.md', content: projectRoadmapMd, mimeType: 'text/markdown' },
      { parentId: 'dir-documents', name: 'config.json', content: sampleJson, mimeType: 'application/json' },
      { parentId: 'dir-pictures', name: 'mosaic-logo.svg', content: mosaicLogoSvg, mimeType: 'image/svg+xml' }
    ];

    for (const f of seedFiles) {
      await this.createFile(f.parentId, f.name, f.content, f.mimeType, false);
    }
  }

  // --- Helper Utilities ---
  _generateId() {
    return 'node_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
  }

  _inferMimeType(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    switch (ext) {
      case 'txt': return 'text/plain';
      case 'md': return 'text/markdown';
      case 'json': return 'application/json';
      case 'js': return 'application/javascript';
      case 'html': return 'text/html';
      case 'css': return 'text/css';
      case 'svg': return 'image/svg+xml';
      case 'png': return 'image/png';
      case 'jpg':
      case 'jpeg': return 'image/jpeg';
      case 'gif': return 'image/gif';
      default: return 'application/octet-stream';
    }
  }

  // --- Node Retrieval & Path Resolution ---
  getNodeById(id) {
    return this.nodes.get(id) || null;
  }

  getChildren(dirId) {
    const results = [];
    for (const node of this.nodes.values()) {
      if (node.parentId === dirId) {
        results.push(node);
      }
    }
    // Sort directories first, then alphabetical by name
    return results.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === 'directory' ? -1 : 1;
      }
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  }

  getPath(nodeOrId) {
    const node = typeof nodeOrId === 'string' ? this.getNodeById(nodeOrId) : nodeOrId;
    if (!node) return null;
    if (node.id === 'root') return '/';

    const parts = [];
    let curr = node;
    while (curr && curr.id !== 'root') {
      parts.unshift(curr.name);
      curr = this.getNodeById(curr.parentId);
    }
    return '/' + parts.join('/');
  }

  normalizePath(basePath, relativePath) {
    if (!relativePath || relativePath === '.') return basePath;
    let target = relativePath.trim();

    if (target === '~') {
      return '/Desktop';
    }
    if (target.startsWith('~/')) {
      target = '/Desktop/' + target.slice(2);
    }

    let absolute;
    if (target.startsWith('/')) {
      absolute = target;
    } else {
      absolute = (basePath === '/' ? '' : basePath) + '/' + target;
    }

    const segments = absolute.split('/').filter(Boolean);
    const resolved = [];
    for (const seg of segments) {
      if (seg === '.') continue;
      if (seg === '..') {
        if (resolved.length > 0) resolved.pop();
      } else {
        resolved.push(seg);
      }
    }
    return '/' + resolved.join('/');
  }

  getNodeByPath(path) {
    if (!path || path === '/') return this.getNodeById('root');
    const segments = path.split('/').filter(Boolean);

    let current = this.getNodeById('root');
    for (const seg of segments) {
      if (!current || current.type !== 'directory') return null;
      const children = this.getChildren(current.id);
      const match = children.find(c => c.name.toLowerCase() === seg.toLowerCase());
      if (!match) return null;
      current = match;
    }
    return current;
  }

  // --- CRUD Operations ---
  async createDirectory(parentPathOrId, name) {
    const parent = typeof parentPathOrId === 'string' && !this.nodes.has(parentPathOrId)
      ? this.getNodeByPath(parentPathOrId)
      : this.getNodeById(parentPathOrId);

    if (!parent) throw new Error('Parent directory does not exist');
    if (parent.type !== 'directory') throw new Error('Target parent is not a directory');

    this._validateName(name);

    // Check duplicate
    const siblings = this.getChildren(parent.id);
    if (siblings.some(s => s.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`An item named "${name}" already exists in this folder.`);
    }

    const now = Date.now();
    const node = {
      id: this._generateId(),
      parentId: parent.id,
      name: name.trim(),
      type: 'directory',
      createdAt: now,
      updatedAt: now
    };

    await this._saveNode(node);
    this.emit('change', { type: 'create', node, parentId: parent.id });
    return node;
  }

  async createFile(parentPathOrId, name, content = '', mimeType = null, emitEvent = true) {
    const parent = typeof parentPathOrId === 'string' && !this.nodes.has(parentPathOrId)
      ? this.getNodeByPath(parentPathOrId)
      : this.getNodeById(parentPathOrId);

    if (!parent) throw new Error('Parent directory does not exist');
    if (parent.type !== 'directory') throw new Error('Target parent is not a directory');

    this._validateName(name);

    const siblings = this.getChildren(parent.id);
    if (siblings.some(s => s.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`An item named "${name}" already exists in this folder.`);
    }

    const now = Date.now();
    const resolvedMime = mimeType || this._inferMimeType(name);
    const size = new Blob([content]).size;

    const node = {
      id: this._generateId(),
      parentId: parent.id,
      name: name.trim(),
      type: 'file',
      content: content,
      mimeType: resolvedMime,
      size: size,
      createdAt: now,
      updatedAt: now
    };

    await this._saveNode(node);
    if (emitEvent) {
      this.emit('change', { type: 'create', node, parentId: parent.id });
    }
    return node;
  }

  async writeFile(pathOrId, content) {
    const node = typeof pathOrId === 'string' && !this.nodes.has(pathOrId)
      ? this.getNodeByPath(pathOrId)
      : this.getNodeById(pathOrId);

    if (!node) throw new Error('File does not exist');
    if (node.type !== 'file') throw new Error('Target is a directory, not a file');

    node.content = content;
    node.size = new Blob([content]).size;
    node.updatedAt = Date.now();

    await this._saveNode(node);
    this.emit('change', { type: 'update', node, parentId: node.parentId });
    return node;
  }

  readFile(pathOrId) {
    const node = typeof pathOrId === 'string' && !this.nodes.has(pathOrId)
      ? this.getNodeByPath(pathOrId)
      : this.getNodeById(pathOrId);

    if (!node) throw new Error('File not found');
    if (node.type !== 'file') throw new Error('Target is a directory');
    return node.content || '';
  }

  async rename(pathOrId, newName) {
    const node = typeof pathOrId === 'string' && !this.nodes.has(pathOrId)
      ? this.getNodeByPath(pathOrId)
      : this.getNodeById(pathOrId);

    if (!node) throw new Error('Target item not found');
    if (node.id === 'root') throw new Error('Cannot rename root directory');

    this._validateName(newName);
    const trimmed = newName.trim();

    if (node.name === trimmed) return node;

    const siblings = this.getChildren(node.parentId);
    if (siblings.some(s => s.id !== node.id && s.name.toLowerCase() === trimmed.toLowerCase())) {
      throw new Error(`An item named "${trimmed}" already exists in this folder.`);
    }

    node.name = trimmed;
    if (node.type === 'file') {
      node.mimeType = this._inferMimeType(trimmed);
    }
    node.updatedAt = Date.now();

    await this._saveNode(node);
    this.emit('change', { type: 'rename', node, parentId: node.parentId });
    return node;
  }

  async delete(pathOrId, recursive = true) {
    const node = typeof pathOrId === 'string' && !this.nodes.has(pathOrId)
      ? this.getNodeByPath(pathOrId)
      : this.getNodeById(pathOrId);

    if (!node) throw new Error('Target item not found');
    if (node.id === 'root') throw new Error('Cannot delete root directory');

    const parentId = node.parentId;

    if (node.type === 'directory') {
      const children = this.getChildren(node.id);
      if (children.length > 0 && !recursive) {
        throw new Error('Directory is not empty');
      }
      // Recursively delete all children
      for (const child of children) {
        await this.delete(child.id, true);
      }
    }

    await this._deleteNodeFromDB(node.id);
    this.emit('change', { type: 'delete', node, parentId });
    return true;
  }

  async move(sourcePathOrId, targetDirPathOrId) {
    const source = typeof sourcePathOrId === 'string' && !this.nodes.has(sourcePathOrId)
      ? this.getNodeByPath(sourcePathOrId)
      : this.getNodeById(sourcePathOrId);

    const target = typeof targetDirPathOrId === 'string' && !this.nodes.has(targetDirPathOrId)
      ? this.getNodeByPath(targetDirPathOrId)
      : this.getNodeById(targetDirPathOrId);

    if (!source) throw new Error('Source not found');
    if (!target) throw new Error('Target directory not found');
    if (target.type !== 'directory') throw new Error('Destination must be a directory');
    if (source.id === 'root') throw new Error('Cannot move root directory');
    if (source.parentId === target.id) return source; // Already there

    // Prevent moving a directory into itself or descendant
    if (source.type === 'directory') {
      let check = target;
      while (check && check.id !== 'root') {
        if (check.id === source.id) {
          throw new Error('Cannot move a directory into itself or its child subdirectory');
        }
        check = this.getNodeById(check.parentId);
      }
    }

    // Check duplicate name in target
    const targetSiblings = this.getChildren(target.id);
    if (targetSiblings.some(s => s.name.toLowerCase() === source.name.toLowerCase())) {
      throw new Error(`An item named "${source.name}" already exists in the destination.`);
    }

    const oldParentId = source.parentId;
    source.parentId = target.id;
    source.updatedAt = Date.now();

    await this._saveNode(source);
    this.emit('change', { type: 'move', node: source, oldParentId, newParentId: target.id });
    return source;
  }

  async copy(sourcePathOrId, targetDirPathOrId) {
    const source = typeof sourcePathOrId === 'string' && !this.nodes.has(sourcePathOrId)
      ? this.getNodeByPath(sourcePathOrId)
      : this.getNodeById(sourcePathOrId);

    const target = typeof targetDirPathOrId === 'string' && !this.nodes.has(targetDirPathOrId)
      ? this.getNodeByPath(targetDirPathOrId)
      : this.getNodeById(targetDirPathOrId);

    if (!source) throw new Error('Source not found');
    if (!target) throw new Error('Target directory not found');
    if (target.type !== 'directory') throw new Error('Destination must be a directory');
    if (source.id === 'root') throw new Error('Cannot copy root directory');

    // Generate copy name if duplicate
    let targetName = source.name;
    const targetSiblings = this.getChildren(target.id);
    if (targetSiblings.some(s => s.name.toLowerCase() === targetName.toLowerCase())) {
      if (source.type === 'file') {
        const parts = source.name.split('.');
        const ext = parts.length > 1 ? '.' + parts.pop() : '';
        const base = parts.join('.');
        targetName = `${base} (Copy)${ext}`;
      } else {
        targetName = `${source.name} (Copy)`;
      }
    }

    const now = Date.now();
    const newId = this._generateId();
    const copyNode = {
      id: newId,
      parentId: target.id,
      name: targetName,
      type: source.type,
      content: source.content || '',
      mimeType: source.mimeType,
      size: source.size || 0,
      createdAt: now,
      updatedAt: now
    };

    await this._saveNode(copyNode);

    if (source.type === 'directory') {
      const children = this.getChildren(source.id);
      for (const child of children) {
        await this.copy(child.id, copyNode.id);
      }
    }

    this.emit('change', { type: 'copy', node: copyNode, parentId: target.id });
    return copyNode;
  }

  search(query, startDirId = 'root') {
    if (!query || !query.trim()) return [];
    const q = query.trim().toLowerCase();
    const matches = [];

    const recurse = (dirId) => {
      const children = this.getChildren(dirId);
      for (const child of children) {
        if (child.name.toLowerCase().includes(q)) {
          matches.push({
            node: child,
            path: this.getPath(child)
          });
        }
        if (child.type === 'directory') {
          recurse(child.id);
        }
      }
    };

    recurse(startDirId);
    return matches;
  }

  async resetToDefault() {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(this.storeName, 'readwrite');
      const store = tx.objectStore(this.storeName);
      const req = store.clear();
      req.onsuccess = async () => {
        this.nodes.clear();
        await this._seedInitialFileSystem();
        this.emit('change', { type: 'reset' });
        resolve();
      };
      req.onerror = () => reject(req.error);
    });
  }

  getStats() {
    let files = 0;
    let directories = 0;
    let totalSize = 0;

    for (const node of this.nodes.values()) {
      if (node.id === 'root') continue;
      if (node.type === 'directory') {
        directories++;
      } else {
        files++;
        totalSize += (node.size || 0);
      }
    }

    return { files, directories, totalSize };
  }

  _validateName(name) {
    if (!name || !name.trim()) {
      throw new Error('Name cannot be empty');
    }
    if (/[\\/:*?"<>|]/.test(name)) {
      throw new Error('Name contains invalid characters (\\ / : * ? " < > |)');
    }
  }
}

// Global singleton instance
window.vfs = new VirtualFileSystem();
