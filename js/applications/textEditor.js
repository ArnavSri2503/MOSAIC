/**
 * MOSAIC Text Editor Application
 * Multi-tab code and document editor with VFS integration, Markdown/JSON support,
 * word/character counting, find & replace, and unsaved changes safety.
 */

class TextEditorApp {
  constructor(windowInstance, args = {}) {
    this.win = windowInstance;
    this.initialPath = args.path || null;
    this.tabs = [];
    this.activeTabId = null;
    this.findBarVisible = false;
  }

  init() {
    this.win.setTitle('Text Editor');
    this.render();
    this.bindEvents();

    if (this.initialPath) {
      this.openFileByPath(this.initialPath);
    } else {
      this.createNewTab('Untitled.txt', '');
    }

    // Intercept window close if any tab has unsaved changes
    this.win.onBeforeClose = () => {
      const dirtyTabs = this.tabs.filter(t => t.isDirty);
      if (dirtyTabs.length > 0) {
        const names = dirtyTabs.map(t => t.title).join(', ');
        const confirmClose = window.confirm(`You have unsaved changes in: ${names}.\nClose anyway?`);
        return confirmClose;
      }
      return true;
    };
  }

  destroy() {
    // cleanup
  }

  render() {
    const body = this.win.getBody();
    body.innerHTML = `
      <div class="text-editor-root">
        <!-- Top Menu Bar -->
        <div class="te-menubar">
          <div class="te-menu-group">
            <button class="te-menu-btn" data-menu="file">File</button>
            <button class="te-menu-btn" data-menu="edit">Edit</button>
            <button class="te-menu-btn" data-menu="view">View</button>
          </div>
          <div class="te-doc-tools">
            <button class="te-tool-btn te-btn-save" title="Save File (Ctrl+S)">
              <svg viewBox="0 0 16 16" width="13" height="13"><path d="M2 2h9l3 3v9H2z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M4 2v4h6V2M5 14v-5h6v5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>
              <span>Save</span>
            </button>
            <button class="te-tool-btn te-btn-find" title="Find and Replace (Ctrl+F)">
              <svg viewBox="0 0 16 16" width="13" height="13"><path d="M7 2a5 5 0 103.5 8.5l3.5 3.5 1-1-3.5-3.5A5 5 0 007 2zm0 2a3 3 0 110 6 3 3 0 010-6z" fill="currentColor"/></svg>
            </button>
            <button class="te-tool-btn te-btn-preview" title="Toggle Preview / Markdown View">
              <svg viewBox="0 0 16 16" width="13" height="13"><path d="M1 8s3-5 7-5 7 5 7 5-3 5-7 5-7-5-7-5z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>
              <span>Preview</span>
            </button>
          </div>
        </div>

        <!-- Find & Replace Bar -->
        <div class="te-find-bar" style="display: none;">
          <div class="te-find-row">
            <input type="text" class="te-input te-find-query" placeholder="Find..." />
            <button class="te-btn-small te-find-prev" title="Previous match">&uarr;</button>
            <button class="te-btn-small te-find-next" title="Next match">&darr;</button>
            <span class="te-find-count">0/0</span>
            <input type="text" class="te-input te-replace-query" placeholder="Replace with..." />
            <button class="te-btn-small te-replace-one">Replace</button>
            <button class="te-btn-small te-replace-all">Replace All</button>
            <button class="te-btn-small te-close-find">&times;</button>
          </div>
        </div>

        <!-- Tab Bar -->
        <div class="te-tabbar">
          <div class="te-tabs-container"></div>
          <button class="te-add-tab-btn" title="New Tab (Ctrl+N)">+</button>
        </div>

        <!-- Editor Work Area -->
        <div class="te-workspace">
          <div class="te-editor-container">
            <div class="te-line-numbers"></div>
            <textarea class="te-textarea" spellcheck="false" wrap="off"></textarea>
          </div>
          <div class="te-preview-pane" style="display:none;"></div>
        </div>

        <!-- Status Bar -->
        <div class="te-statusbar">
          <span class="te-status-mode">Plain Text</span>
          <span class="te-status-counts">Lines: 1 | Words: 0 | Chars: 0</span>
          <span class="te-status-path">New Document</span>
          <span class="te-status-encoding">UTF-8</span>
        </div>
      </div>
    `;
  }

  createNewTab(title = 'Untitled.txt', content = '', filePath = null, fileId = null) {
    const tabId = 'tab_' + Math.random().toString(36).substr(2, 9);
    const mode = this._detectMode(title);

    const tab = {
      id: tabId,
      title: title,
      content: content,
      savedContent: content,
      filePath: filePath,
      fileId: fileId,
      isDirty: false,
      mode: mode,
      previewActive: false
    };

    this.tabs.push(tab);
    this.renderTabs();
    this.selectTab(tabId);
    return tab;
  }

  async openFileByPath(filePath) {
    try {
      const node = window.vfs.getNodeByPath(filePath);
      if (!node) {
        window.desktop?.showToast('Error', `File not found: ${filePath}`, 'error');
        if (this.tabs.length === 0) this.createNewTab();
        return;
      }

      // Check if already open in a tab
      const existing = this.tabs.find(t => t.filePath === filePath);
      if (existing) {
        this.selectTab(existing.id);
        return;
      }

      const content = window.vfs.readFile(node.id);
      this.createNewTab(node.name, content, filePath, node.id);
    } catch (err) {
      window.desktop?.showToast('Open Error', err.message, 'error');
      if (this.tabs.length === 0) this.createNewTab();
    }
  }

  renderTabs() {
    const body = this.win.getBody();
    const container = body.querySelector('.te-tabs-container');
    if (!container) return;

    container.innerHTML = this.tabs.map(t => `
      <div class="te-tab ${t.id === this.activeTabId ? 'active' : ''} ${t.isDirty ? 'dirty' : ''}" data-tab-id="${t.id}">
        <span class="te-tab-title" title="${this.escapeHtml(t.filePath || t.title)}">${this.escapeHtml(t.title)}</span>
        <span class="te-tab-dirty-dot">●</span>
        <button class="te-tab-close" title="Close Tab">&times;</button>
      </div>
    `).join('');

    // Bind tab clicks
    const tabEls = container.querySelectorAll('.te-tab');
    tabEls.forEach(el => {
      const tid = el.dataset.tabId;
      el.addEventListener('click', (e) => {
        if (!e.target.closest('.te-tab-close')) {
          this.selectTab(tid);
        }
      });

      el.querySelector('.te-tab-close')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeTab(tid);
      });
    });
  }

  selectTab(tabId) {
    const tab = this.tabs.find(t => t.id === tabId);
    if (!tab) return;

    // Save current textarea content to prior active tab if needed
    if (this.activeTabId) {
      const prevTab = this.tabs.find(t => t.id === this.activeTabId);
      if (prevTab) {
        const textarea = this.win.getBody().querySelector('.te-textarea');
        if (textarea) prevTab.content = textarea.value;
      }
    }

    this.activeTabId = tabId;
    this.renderTabs();

    const body = this.win.getBody();
    const textarea = body.querySelector('.te-textarea');
    const previewPane = body.querySelector('.te-preview-pane');
    const statusMode = body.querySelector('.te-status-mode');
    const statusPath = body.querySelector('.te-status-path');

    if (textarea) {
      textarea.value = tab.content;
      this.updateLineNumbers();
      this.updateStatusCounts();
      textarea.focus();
    }

    if (statusMode) {
      statusMode.textContent = tab.mode.toUpperCase();
    }

    if (statusPath) {
      statusPath.textContent = tab.filePath || 'Unsaved Document';
    }

    this.win.setTitle(`Text Editor - ${tab.title}${tab.isDirty ? ' *' : ''}`);

    if (previewPane) {
      if (tab.previewActive) {
        previewPane.style.display = 'block';
        this.renderPreview(tab);
      } else {
        previewPane.style.display = 'none';
      }
    }
  }

  closeTab(tabId) {
    const tab = this.tabs.find(t => t.id === tabId);
    if (!tab) return;

    if (tab.isDirty) {
      const confirmClose = window.confirm(`Save changes to "${tab.title}" before closing?`);
      if (confirmClose) {
        this.saveCurrentTab(false);
      }
    }

    const idx = this.tabs.findIndex(t => t.id === tabId);
    this.tabs.splice(idx, 1);

    if (this.tabs.length === 0) {
      this.createNewTab();
    } else {
      const nextIdx = Math.max(0, idx - 1);
      this.selectTab(this.tabs[nextIdx].id);
    }
  }

  getActiveTab() {
    return this.tabs.find(t => t.id === this.activeTabId) || null;
  }

  async saveCurrentTab(promptSaveAs = false) {
    const tab = this.getActiveTab();
    if (!tab) return;

    const textarea = this.win.getBody().querySelector('.te-textarea');
    if (textarea) tab.content = textarea.value;

    if (!tab.filePath || promptSaveAs) {
      // Prompt for path or file name
      window.desktop?.showPromptDialog('Save File', 'Enter file name with extension (e.g. notes.md):', tab.title, async (fileName) => {
        if (!fileName) return;
        const targetPath = '/Desktop/' + fileName;
        try {
          // Check if file exists
          let node = window.vfs.getNodeByPath(targetPath);
          if (node) {
            await window.vfs.writeFile(node.id, tab.content);
          } else {
            const desktopNode = window.vfs.getNodeByPath('/Desktop');
            node = await window.vfs.createFile(desktopNode.id, fileName, tab.content);
          }

          tab.filePath = targetPath;
          tab.fileId = node.id;
          tab.title = fileName;
          tab.savedContent = tab.content;
          tab.isDirty = false;
          tab.mode = this._detectMode(fileName);

          this.renderTabs();
          this.selectTab(tab.id);
          window.desktop?.showToast('File Saved', `Saved to ${targetPath}`);
        } catch (err) {
          window.desktop?.showToast('Save Error', err.message, 'error');
        }
      });
    } else {
      // Save directly to existing file
      try {
        await window.vfs.writeFile(tab.fileId || tab.filePath, tab.content);
        tab.savedContent = tab.content;
        tab.isDirty = false;
        this.renderTabs();
        this.win.setTitle(`Text Editor - ${tab.title}`);
        window.desktop?.showToast('File Saved', `Saved ${tab.title}`);
      } catch (err) {
        window.desktop?.showToast('Save Error', err.message, 'error');
      }
    }
  }

  promptOpenFile() {
    window.desktop?.showPromptDialog('Open File', 'Enter virtual file path (e.g. /Desktop/Welcome.md):', '/Desktop/Welcome.md', (path) => {
      if (path) this.openFileByPath(path);
    });
  }

  _detectMode(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    if (ext === 'md') return 'markdown';
    if (ext === 'json') return 'json';
    if (ext === 'js') return 'javascript';
    if (ext === 'html') return 'html';
    if (ext === 'css') return 'css';
    return 'plain';
  }

  updateLineNumbers() {
    const body = this.win.getBody();
    const textarea = body.querySelector('.te-textarea');
    const lineNumbers = body.querySelector('.te-line-numbers');
    if (!textarea || !lineNumbers) return;

    const lineCount = (textarea.value.match(/\n/g) || []).length + 1;
    let numbers = '';
    for (let i = 1; i <= lineCount; i++) {
      numbers += `<div>${i}</div>`;
    }
    lineNumbers.innerHTML = numbers;
  }

  updateStatusCounts() {
    const body = this.win.getBody();
    const textarea = body.querySelector('.te-textarea');
    const countsEl = body.querySelector('.te-status-counts');
    if (!textarea || !countsEl) return;

    const text = textarea.value;
    const lines = (text.match(/\n/g) || []).length + 1;
    const chars = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;

    countsEl.textContent = `Lines: ${lines} | Words: ${words} | Chars: ${chars}`;
  }

  togglePreview() {
    const tab = this.getActiveTab();
    if (!tab) return;

    tab.previewActive = !tab.previewActive;
    const body = this.win.getBody();
    const previewPane = body.querySelector('.te-preview-pane');
    const btnPreview = body.querySelector('.te-btn-preview');

    if (tab.previewActive) {
      previewPane.style.display = 'block';
      btnPreview.classList.add('active');
      this.renderPreview(tab);
    } else {
      previewPane.style.display = 'none';
      btnPreview.classList.remove('active');
    }
  }

  renderPreview(tab) {
    const body = this.win.getBody();
    const previewPane = body.querySelector('.te-preview-pane');
    if (!previewPane) return;

    const content = tab.content;
    if (tab.mode === 'markdown') {
      previewPane.innerHTML = this.renderMarkdown(content);
    } else if (tab.mode === 'json') {
      try {
        const parsed = JSON.parse(content);
        previewPane.innerHTML = `<pre class="te-highlight-json">${this.syntaxHighlightJSON(parsed)}</pre>`;
      } catch (err) {
        previewPane.innerHTML = `<div class="te-json-error">JSON Parse Error: ${this.escapeHtml(err.message)}</div><pre>${this.escapeHtml(content)}</pre>`;
      }
    } else {
      previewPane.innerHTML = `<pre>${this.escapeHtml(content)}</pre>`;
    }
  }

  syntaxHighlightJSON(json) {
    const str = typeof json !== 'string' ? JSON.stringify(json, undefined, 2) : json;
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
      (match) => {
        let cls = 'json-number';
        if (/^"/.test(match)) {
          if (/:$/.test(match)) {
            cls = 'json-key';
          } else {
            cls = 'json-string';
          }
        } else if (/true|false/.test(match)) {
          cls = 'json-boolean';
        } else if (/null/.test(match)) {
          cls = 'json-null';
        }
        return `<span class="${cls}">${match}</span>`;
      }
    );
  }

  renderMarkdown(text) {
    // Clean, fast native markdown renderer
    let html = this.escapeHtml(text);

    // Headers
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

    // Bold & Italic
    html = html.replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>');
    html = html.replace(/\*(.*?)\*/gim, '<em>$1</em>');

    // Code blocks & inline code
    html = html.replace(/```([\s\S]*?)```/gim, '<pre><code>$1</code></pre>');
    html = html.replace(/`([^`]+)`/gim, '<code>$1</code>');

    // Blockquotes
    html = html.replace(/^\> (.*$)/gim, '<blockquote>$1</blockquote>');

    // Unordered lists
    html = html.replace(/^\- (.*$)/gim, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/gim, '<ul>$1</ul>');

    // Line breaks
    html = html.replace(/\n\n/gim, '<br/><br/>');

    return `<div class="te-markdown-rendered">${html}</div>`;
  }

  toggleFindBar() {
    const body = this.win.getBody();
    const findBar = body.querySelector('.te-find-bar');
    if (!findBar) return;

    this.findBarVisible = !this.findBarVisible;
    findBar.style.display = this.findBarVisible ? 'block' : 'none';

    if (this.findBarVisible) {
      const input = findBar.querySelector('.te-find-query');
      input?.focus();
      input?.select();
    }
  }

  executeFind(direction = 1) {
    const body = this.win.getBody();
    const query = body.querySelector('.te-find-query')?.value;
    const textarea = body.querySelector('.te-textarea');
    const countEl = body.querySelector('.te-find-count');
    if (!query || !textarea) return;

    const val = textarea.value;
    const regex = new RegExp(this.escapeRegExp(query), 'gi');
    const matches = [];
    let m;
    while ((m = regex.exec(val)) !== null) {
      matches.push({ start: m.index, end: m.index + m[0].length });
    }

    if (countEl) {
      countEl.textContent = matches.length > 0 ? `${matches.length} matches` : 'No matches';
    }

    if (matches.length === 0) return;

    const currentPos = textarea.selectionStart;
    let target = matches[0];

    if (direction === 1) {
      // Next
      target = matches.find(item => item.start > currentPos) || matches[0];
    } else {
      // Prev
      target = matches.reverse().find(item => item.end < currentPos) || matches[0];
    }

    textarea.focus();
    textarea.setSelectionRange(target.start, target.end);
  }

  executeReplace(all = false) {
    const body = this.win.getBody();
    const query = body.querySelector('.te-find-query')?.value;
    const replaceWith = body.querySelector('.te-replace-query')?.value || '';
    const textarea = body.querySelector('.te-textarea');
    const tab = this.getActiveTab();
    if (!query || !textarea || !tab) return;

    if (all) {
      const regex = new RegExp(this.escapeRegExp(query), 'g');
      textarea.value = textarea.value.replace(regex, replaceWith);
    } else {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const selected = textarea.value.substring(start, end);

      if (selected.toLowerCase() === query.toLowerCase()) {
        textarea.setRangeText(replaceWith, start, end, 'end');
      }
      this.executeFind(1);
    }

    tab.content = textarea.value;
    tab.isDirty = tab.content !== tab.savedContent;
    this.renderTabs();
    this.updateLineNumbers();
    this.updateStatusCounts();
  }

  escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
    const body = this.win.getBody();
    const textarea = body.querySelector('.te-textarea');
    const lineNumbers = body.querySelector('.te-line-numbers');

    // Input in Textarea
    textarea.addEventListener('input', () => {
      const tab = this.getActiveTab();
      if (tab) {
        tab.content = textarea.value;
        const dirtyNow = tab.content !== tab.savedContent;
        if (dirtyNow !== tab.isDirty) {
          tab.isDirty = dirtyNow;
          this.renderTabs();
          this.win.setTitle(`Text Editor - ${tab.title}${tab.isDirty ? ' *' : ''}`);
        }
      }
      this.updateLineNumbers();
      this.updateStatusCounts();

      if (tab && tab.previewActive) {
        this.renderPreview(tab);
      }
    });

    // Synchronize scrolling between textarea and line numbers
    textarea.addEventListener('scroll', () => {
      if (lineNumbers) {
        lineNumbers.scrollTop = textarea.scrollTop;
      }
    });

    // Support Tab key for indentation in textarea
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        textarea.value = textarea.value.substring(0, start) + '  ' + textarea.value.substring(end);
        textarea.selectionStart = textarea.selectionEnd = start + 2;
        textarea.dispatchEvent(new Event('input'));
      }
    });

    // Add Tab Button
    body.querySelector('.te-add-tab-btn')?.addEventListener('click', () => {
      this.createNewTab();
    });

    // Save Button
    body.querySelector('.te-btn-save')?.addEventListener('click', () => {
      this.saveCurrentTab();
    });

    // Find Button
    body.querySelector('.te-btn-find')?.addEventListener('click', () => {
      this.toggleFindBar();
    });

    // Preview Button
    body.querySelector('.te-btn-preview')?.addEventListener('click', () => {
      this.togglePreview();
    });

    // Find & Replace actions
    body.querySelector('.te-find-next')?.addEventListener('click', () => this.executeFind(1));
    body.querySelector('.te-find-prev')?.addEventListener('click', () => this.executeFind(-1));
    body.querySelector('.te-replace-one')?.addEventListener('click', () => this.executeReplace(false));
    body.querySelector('.te-replace-all')?.addEventListener('click', () => this.executeReplace(true));
    body.querySelector('.te-close-find')?.addEventListener('click', () => this.toggleFindBar());

    body.querySelector('.te-find-query')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.executeFind(e.shiftKey ? -1 : 1);
      }
    });

    // Menubar Buttons
    const menuBtns = body.querySelectorAll('.te-menu-btn');
    menuBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const menuType = btn.dataset.menu;
        const rect = btn.getBoundingClientRect();
        this._showMenubarDropdown(menuType, rect.left, rect.bottom);
      });
    });

    // Keyboard Shortcuts inside Editor window
    body.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        e.stopPropagation();
        this.saveCurrentTab(e.shiftKey);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        e.stopPropagation();
        this.toggleFindBar();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        e.stopPropagation();
        this.createNewTab();
      }
    });
  }

  _showMenubarDropdown(type, x, y) {
    let items = [];
    if (type === 'file') {
      items = [
        { label: 'New File', icon: '📄', shortcut: 'Ctrl+N', action: () => this.createNewTab() },
        { label: 'Open...', icon: '📂', action: () => this.promptOpenFile() },
        { separator: true },
        { label: 'Save', icon: '💾', shortcut: 'Ctrl+S', action: () => this.saveCurrentTab(false) },
        { label: 'Save As...', icon: '💾', shortcut: 'Ctrl+Shift+S', action: () => this.saveCurrentTab(true) },
        { separator: true },
        { label: 'Close Tab', icon: '✕', action: () => this.closeTab(this.activeTabId) }
      ];
    } else if (type === 'edit') {
      items = [
        { label: 'Find & Replace', icon: '🔍', shortcut: 'Ctrl+F', action: () => this.toggleFindBar() },
        {
          label: 'Format / Beautify JSON',
          icon: '✨',
          action: () => {
            const tab = this.getActiveTab();
            const textarea = this.win.getBody().querySelector('.te-textarea');
            if (!textarea || !tab) return;
            try {
              const obj = JSON.parse(textarea.value);
              textarea.value = JSON.stringify(obj, null, 2);
              textarea.dispatchEvent(new Event('input'));
              window.desktop?.showToast('Editor', 'JSON formatted successfully');
            } catch (err) {
              window.desktop?.showToast('Format Failed', 'Invalid JSON syntax', 'error');
            }
          }
        }
      ];
    } else if (type === 'view') {
      items = [
        { label: 'Toggle Preview', icon: '👁️', action: () => this.togglePreview() },
        {
          label: 'Toggle Word Wrap',
          icon: '↩️',
          action: () => {
            const textarea = this.win.getBody().querySelector('.te-textarea');
            if (textarea) {
              textarea.wrap = textarea.wrap === 'off' ? 'on' : 'off';
            }
          }
        }
      ];
    }

    window.desktop?.showContextMenu(x, y, items);
  }
}

window.TextEditorApp = TextEditorApp;
