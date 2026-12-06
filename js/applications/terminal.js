/**
 * MOSAIC Terminal Application
 * Virtual shell emulator connected to the VFS.
 * Supports: help, clear, pwd, ls, cd, mkdir, touch, cat, echo, rm, tree, cp, mv, history, date, whoami.
 * Includes command history navigation (Up/Down) and Tab autocompletion.
 */

class TerminalApp {
  constructor(windowInstance, args = {}) {
    this.win = windowInstance;
    this.currentPath = args.path || '/Desktop';
    this.history = [];
    this.historyIndex = -1;
    this.username = 'user';
    this.hostname = 'mosaic';
  }

  init() {
    this.win.setTitle('Terminal');
    this.render();
    this.bindEvents();

    // Print welcome banner
    this.writeOutput(`MOSAIC Virtual Terminal [Version 1.0.0]
Connected to MOSAIC VFS. Type <span class="term-hl">help</span> for a list of commands.
`);
    this.prompt();
  }

  destroy() {
    // cleanup
  }

  render() {
    const body = this.win.getBody();
    body.innerHTML = `
      <div class="terminal-root">
        <div class="terminal-output"></div>
        <div class="terminal-input-row">
          <span class="terminal-prompt-label"></span>
          <input type="text" class="terminal-input" spellcheck="false" autocomplete="off" />
        </div>
      </div>
    `;
    this.updatePromptLabel();
  }

  updatePromptLabel() {
    const body = this.win.getBody();
    const label = body.querySelector('.terminal-prompt-label');
    if (!label) return;

    let displayPath = this.currentPath;
    if (displayPath === '/Desktop') {
      displayPath = '~';
    } else if (displayPath.startsWith('/Desktop/')) {
      displayPath = '~' + displayPath.slice('/Desktop'.length);
    }

    label.innerHTML = `<span class="term-user">${this.username}@${this.hostname}</span>:<span class="term-path">${this.escapeHtml(displayPath)}</span>$&nbsp;`;
  }

  writeOutput(html, addNewline = true) {
    const body = this.win.getBody();
    const output = body.querySelector('.terminal-output');
    if (!output) return;

    const line = document.createElement('div');
    line.className = 'term-line';
    line.innerHTML = html;
    output.appendChild(line);

    this.scrollToBottom();
  }

  scrollToBottom() {
    const body = this.win.getBody();
    const root = body.querySelector('.terminal-root');
    if (root) {
      root.scrollTop = root.scrollHeight;
    }
  }

  prompt() {
    this.updatePromptLabel();
    const body = this.win.getBody();
    const input = body.querySelector('.terminal-input');
    if (input) {
      input.value = '';
      input.focus();
    }
    this.scrollToBottom();
  }

  async executeCommand(rawCommand) {
    const trimmed = rawCommand.trim();
    if (!trimmed) {
      this.prompt();
      return;
    }

    // Add to history
    this.history.push(rawCommand);
    this.historyIndex = this.history.length;

    // Echo command line
    const label = this.win.getBody().querySelector('.terminal-prompt-label').innerHTML;
    this.writeOutput(`${label}<span class="term-cmd">${this.escapeHtml(rawCommand)}</span>`);

    // Check redirection (e.g. echo hello > file.txt or >> file.txt)
    let commandStr = trimmed;
    let redirectOp = null; // '>' or '>>'
    let redirectTarget = null;

    if (commandStr.includes('>>')) {
      const parts = commandStr.split('>>');
      commandStr = parts[0].trim();
      redirectOp = '>>';
      redirectTarget = parts[1].trim();
    } else if (commandStr.includes('>')) {
      const parts = commandStr.split('>');
      commandStr = parts[0].trim();
      redirectOp = '>';
      redirectTarget = parts[1].trim();
    }

    const tokens = this._tokenize(commandStr);
    const cmd = tokens[0]?.toLowerCase();
    const args = tokens.slice(1);

    let outputResult = null;

    try {
      switch (cmd) {
        case 'help':
          outputResult = this.cmdHelp();
          break;
        case 'clear':
          this.cmdClear();
          return;
        case 'pwd':
          outputResult = this.currentPath;
          break;
        case 'ls':
          outputResult = await this.cmdLs(args);
          break;
        case 'cd':
          outputResult = await this.cmdCd(args);
          break;
        case 'mkdir':
          outputResult = await this.cmdMkdir(args);
          break;
        case 'touch':
          outputResult = await this.cmdTouch(args);
          break;
        case 'cat':
          outputResult = await this.cmdCat(args);
          break;
        case 'echo':
          outputResult = this.cmdEcho(args);
          break;
        case 'rm':
          outputResult = await this.cmdRm(args);
          break;
        case 'tree':
          outputResult = await this.cmdTree(args);
          break;
        case 'cp':
          outputResult = await this.cmdCp(args);
          break;
        case 'mv':
          outputResult = await this.cmdMv(args);
          break;
        case 'whoami':
          outputResult = this.username;
          break;
        case 'date':
          outputResult = new Date().toString();
          break;
        case 'history':
          outputResult = this.history.map((h, i) => `  ${(i + 1).toString().padStart(4, ' ')}  ${this.escapeHtml(h)}`).join('\n');
          break;
        default:
          outputResult = `<span class="term-err">mosaic: command not found: ${this.escapeHtml(cmd)}. Type 'help' for available commands.</span>`;
          break;
      }
    } catch (err) {
      outputResult = `<span class="term-err">Error: ${this.escapeHtml(err.message)}</span>`;
    }

    if (redirectTarget && redirectOp) {
      await this.handleRedirection(outputResult, redirectOp, redirectTarget);
    } else if (outputResult !== null && outputResult !== undefined) {
      this.writeOutput(outputResult);
    }

    this.prompt();
  }

  async handleRedirection(content, op, targetFile) {
    try {
      const cleanContent = this.stripHtml(content || '');
      const resolvedPath = window.vfs.normalizePath(this.currentPath, targetFile);
      const existing = window.vfs.getNodeByPath(resolvedPath);

      if (existing) {
        if (existing.type !== 'file') {
          this.writeOutput(`<span class="term-err">Cannot redirect to directory: ${this.escapeHtml(targetFile)}</span>`);
          return;
        }
        const newText = op === '>>' ? (existing.content + '\n' + cleanContent) : cleanContent;
        await window.vfs.writeFile(existing.id, newText);
      } else {
        const parentPath = resolvedPath.substring(0, resolvedPath.lastIndexOf('/')) || '/';
        const fileName = resolvedPath.split('/').pop();
        const parentNode = window.vfs.getNodeByPath(parentPath);
        if (!parentNode) {
          this.writeOutput(`<span class="term-err">Directory does not exist: ${this.escapeHtml(parentPath)}</span>`);
          return;
        }
        await window.vfs.createFile(parentNode.id, fileName, cleanContent);
      }
    } catch (err) {
      this.writeOutput(`<span class="term-err">Redirect Error: ${this.escapeHtml(err.message)}</span>`);
    }
  }

  _tokenize(str) {
    const regex = /[^\s"']+|"([^"]*)"|'([^']*)'/g;
    const tokens = [];
    let match;
    while ((match = regex.exec(str)) !== null) {
      tokens.push(match[1] || match[2] || match[0]);
    }
    return tokens;
  }

  cmdHelp() {
    return `<div class="term-help">
<strong>MOSAIC Simulated Shell - Available Commands:</strong>
  <span class="term-hl">help</span>              Show this help menu
  <span class="term-hl">clear</span>             Clear the terminal screen
  <span class="term-hl">pwd</span>               Print current working directory
  <span class="term-hl">ls [-l -a] [path]</span> List directory contents
  <span class="term-hl">cd [path]</span>         Change directory
  <span class="term-hl">mkdir [-p] &lt;dir&gt;</span>    Create a new directory
  <span class="term-hl">touch &lt;file&gt;</span>       Create an empty file or update timestamp
  <span class="term-hl">cat &lt;file&gt;</span>         Display file contents
  <span class="term-hl">echo &lt;text&gt;</span>        Print text (supports &gt; and &gt;&gt; redirection)
  <span class="term-hl">rm [-r] &lt;item&gt;</span>      Remove a file or directory
  <span class="term-hl">tree [path]</span>        Display recursive ASCII directory tree
  <span class="term-hl">cp &lt;src&gt; &lt;dst&gt;</span>      Copy file or directory
  <span class="term-hl">mv &lt;src&gt; &lt;dst&gt;</span>      Move or rename file/directory
  <span class="term-hl">whoami</span>             Print current user
  <span class="term-hl">date</span>               Print system date and time
  <span class="term-hl">history</span>            List executed command history
</div>`;
  }

  cmdClear() {
    const output = this.win.getBody().querySelector('.terminal-output');
    if (output) output.innerHTML = '';
    this.prompt();
  }

  async cmdLs(args) {
    let longFormat = false;
    let showAll = false;
    let targetPath = this.currentPath;

    for (const a of args) {
      if (a.startsWith('-')) {
        if (a.includes('l')) longFormat = true;
        if (a.includes('a')) showAll = true;
      } else {
        targetPath = window.vfs.normalizePath(this.currentPath, a);
      }
    }

    const node = window.vfs.getNodeByPath(targetPath);
    if (!node) {
      return `<span class="term-err">ls: cannot access '${this.escapeHtml(targetPath)}': No such file or directory</span>`;
    }

    if (node.type === 'file') {
      return longFormat
        ? `-rw-r--r--  1 user mosaic ${node.size} ${this._formatDate(node.updatedAt)} <span class="term-file">${this.escapeHtml(node.name)}</span>`
        : `<span class="term-file">${this.escapeHtml(node.name)}</span>`;
    }

    const children = window.vfs.getChildren(node.id);
    if (children.length === 0) return '';

    if (!longFormat) {
      return children.map(c => {
        return c.type === 'directory'
          ? `<span class="term-dir">${this.escapeHtml(c.name)}/</span>`
          : `<span class="term-file">${this.escapeHtml(c.name)}</span>`;
      }).join('  ');
    }

    // Long listing format
    const lines = children.map(c => {
      const isDir = c.type === 'directory';
      const perms = isDir ? 'drwxr-xr-x' : '-rw-r--r--';
      const size = isDir ? 4096 : (c.size || 0);
      const name = isDir
        ? `<span class="term-dir">${this.escapeHtml(c.name)}/</span>`
        : `<span class="term-file">${this.escapeHtml(c.name)}</span>`;
      return `${perms}  1 user mosaic ${size.toString().padStart(6, ' ')}  ${this._formatDate(c.updatedAt)}  ${name}`;
    });

    return `total ${children.length}\n` + lines.join('\n');
  }

  async cmdCd(args) {
    const target = args[0] || '~';
    const resolved = window.vfs.normalizePath(this.currentPath, target);
    const node = window.vfs.getNodeByPath(resolved);

    if (!node) {
      return `<span class="term-err">cd: no such file or directory: ${this.escapeHtml(target)}</span>`;
    }
    if (node.type !== 'directory') {
      return `<span class="term-err">cd: not a directory: ${this.escapeHtml(target)}</span>`;
    }

    this.currentPath = window.vfs.getPath(node);
    this.updatePromptLabel();
    return null;
  }

  async cmdMkdir(args) {
    if (!args.length) return `<span class="term-err">mkdir: missing operand</span>`;

    const dirName = args[args.length - 1];
    const resolvedPath = window.vfs.normalizePath(this.currentPath, dirName);
    const parentPath = resolvedPath.substring(0, resolvedPath.lastIndexOf('/')) || '/';
    const name = resolvedPath.split('/').pop();

    const parentNode = window.vfs.getNodeByPath(parentPath);
    if (!parentNode) {
      return `<span class="term-err">mkdir: cannot create directory '${this.escapeHtml(dirName)}': No such file or directory</span>`;
    }

    await window.vfs.createDirectory(parentNode.id, name);
    return null;
  }

  async cmdTouch(args) {
    if (!args.length) return `<span class="term-err">touch: missing file operand</span>`;

    for (const fileName of args) {
      const resolvedPath = window.vfs.normalizePath(this.currentPath, fileName);
      const existing = window.vfs.getNodeByPath(resolvedPath);

      if (existing) {
        existing.updatedAt = Date.now();
        await window.vfs._saveNode(existing);
      } else {
        const parentPath = resolvedPath.substring(0, resolvedPath.lastIndexOf('/')) || '/';
        const name = resolvedPath.split('/').pop();
        const parentNode = window.vfs.getNodeByPath(parentPath);
        if (!parentNode) {
          return `<span class="term-err">touch: cannot touch '${this.escapeHtml(fileName)}': No such directory</span>`;
        }
        await window.vfs.createFile(parentNode.id, name, '');
      }
    }
    return null;
  }

  async cmdCat(args) {
    if (!args.length) return `<span class="term-err">cat: missing file operand</span>`;

    const target = args[0];
    const resolvedPath = window.vfs.normalizePath(this.currentPath, target);
    const node = window.vfs.getNodeByPath(resolvedPath);

    if (!node) {
      return `<span class="term-err">cat: ${this.escapeHtml(target)}: No such file or directory</span>`;
    }
    if (node.type === 'directory') {
      return `<span class="term-err">cat: ${this.escapeHtml(target)}: Is a directory</span>`;
    }

    return `<pre class="term-cat-content">${this.escapeHtml(node.content || '')}</pre>`;
  }

  cmdEcho(args) {
    return this.escapeHtml(args.join(' '));
  }

  async cmdRm(args) {
    let recursive = false;
    const targets = [];

    for (const a of args) {
      if (a === '-r' || a === '-rf' || a === '-R') {
        recursive = true;
      } else {
        targets.push(a);
      }
    }

    if (!targets.length) return `<span class="term-err">rm: missing operand</span>`;

    for (const t of targets) {
      const resolved = window.vfs.normalizePath(this.currentPath, t);
      const node = window.vfs.getNodeByPath(resolved);
      if (!node) {
        return `<span class="term-err">rm: cannot remove '${this.escapeHtml(t)}': No such file or directory</span>`;
      }
      if (node.type === 'directory' && !recursive) {
        return `<span class="term-err">rm: cannot remove '${this.escapeHtml(t)}': Is a directory (use -r)</span>`;
      }
      await window.vfs.delete(node.id, recursive);
    }
    return null;
  }

  async cmdTree(args) {
    const target = args[0] || '.';
    const resolved = window.vfs.normalizePath(this.currentPath, target);
    const rootNode = window.vfs.getNodeByPath(resolved);

    if (!rootNode) {
      return `<span class="term-err">tree: '${this.escapeHtml(target)}': No such file or directory</span>`;
    }

    let output = `<span class="term-dir">${this.escapeHtml(rootNode.name || '/')}</span>\n`;
    let dirCount = 0;
    let fileCount = 0;

    const buildTree = (dirId, prefix) => {
      const children = window.vfs.getChildren(dirId);
      children.forEach((child, idx) => {
        const isLast = idx === children.length - 1;
        const branch = isLast ? '└── ' : '├── ';
        const nextPrefix = prefix + (isLast ? '    ' : '│   ');

        if (child.type === 'directory') {
          dirCount++;
          output += `${prefix}${branch}<span class="term-dir">${this.escapeHtml(child.name)}</span>\n`;
          buildTree(child.id, nextPrefix);
        } else {
          fileCount++;
          output += `${prefix}${branch}<span class="term-file">${this.escapeHtml(child.name)}</span>\n`;
        }
      });
    };

    if (rootNode.type === 'directory') {
      buildTree(rootNode.id, '');
    }

    output += `\n${dirCount} directories, ${fileCount} files`;
    return `<pre class="term-tree">${output}</pre>`;
  }

  async cmdCp(args) {
    if (args.length < 2) return `<span class="term-err">cp: missing destination file operand</span>`;
    const src = args[0];
    const dst = args[1];

    const srcPath = window.vfs.normalizePath(this.currentPath, src);
    const dstPath = window.vfs.normalizePath(this.currentPath, dst);

    const srcNode = window.vfs.getNodeByPath(srcPath);
    const dstNode = window.vfs.getNodeByPath(dstPath);

    if (!srcNode) return `<span class="term-err">cp: cannot stat '${this.escapeHtml(src)}': No such file or directory</span>`;
    if (!dstNode || dstNode.type !== 'directory') {
      return `<span class="term-err">cp: target '${this.escapeHtml(dst)}' is not a directory</span>`;
    }

    await window.vfs.copy(srcNode.id, dstNode.id);
    return null;
  }

  async cmdMv(args) {
    if (args.length < 2) return `<span class="term-err">mv: missing destination file operand</span>`;
    const src = args[0];
    const dst = args[1];

    const srcPath = window.vfs.normalizePath(this.currentPath, src);
    const dstPath = window.vfs.normalizePath(this.currentPath, dst);

    const srcNode = window.vfs.getNodeByPath(srcPath);
    if (!srcNode) return `<span class="term-err">mv: cannot stat '${this.escapeHtml(src)}': No such file or directory</span>`;

    const dstNode = window.vfs.getNodeByPath(dstPath);
    if (dstNode && dstNode.type === 'directory') {
      await window.vfs.move(srcNode.id, dstNode.id);
    } else {
      // Renaming in place or moving
      const parentPath = dstPath.substring(0, dstPath.lastIndexOf('/')) || '/';
      const newName = dstPath.split('/').pop();
      const parentNode = window.vfs.getNodeByPath(parentPath);
      if (!parentNode) return `<span class="term-err">mv: cannot move to '${this.escapeHtml(dst)}': No such directory</span>`;

      if (srcNode.parentId !== parentNode.id) {
        await window.vfs.move(srcNode.id, parentNode.id);
      }
      await window.vfs.rename(srcNode.id, newName);
    }
    return null;
  }

  handleTabCompletion(input) {
    const val = input.value;
    const tokens = val.split(' ');
    const lastToken = tokens[tokens.length - 1];

    if (tokens.length === 1) {
      // Complete command
      const cmds = ['help', 'clear', 'pwd', 'ls', 'cd', 'mkdir', 'touch', 'cat', 'echo', 'rm', 'tree', 'cp', 'mv', 'whoami', 'date', 'history'];
      const matches = cmds.filter(c => c.startsWith(lastToken.toLowerCase()));
      if (matches.length === 1) {
        input.value = matches[0] + ' ';
      } else if (matches.length > 1) {
        this.writeOutput(matches.join('  '));
        this.prompt();
        input.value = val;
      }
    } else {
      // Complete path/file name
      const curr = window.vfs.getNodeByPath(this.currentPath);
      if (!curr) return;
      const children = window.vfs.getChildren(curr.id);
      const matches = children.filter(c => c.name.toLowerCase().startsWith(lastToken.toLowerCase()));

      if (matches.length === 1) {
        const match = matches[0];
        tokens[tokens.length - 1] = match.name + (match.type === 'directory' ? '/' : ' ');
        input.value = tokens.join(' ');
      } else if (matches.length > 1) {
        this.writeOutput(matches.map(m => m.name + (m.type === 'directory' ? '/' : '')).join('  '));
        this.prompt();
        input.value = val;
      }
    }
  }

  _formatDate(ts) {
    if (!ts) return 'Jan 01 00:00';
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: '2-digit' }) + ' ' +
      d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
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

  stripHtml(html) {
    const div = document.createElement('div');
    div.innerHTML = html;
    return div.textContent || div.innerText || '';
  }

  bindEvents() {
    const body = this.win.getBody();
    const input = body.querySelector('.terminal-input');
    const root = body.querySelector('.terminal-root');

    // Click anywhere in terminal body to focus input
    root.addEventListener('click', () => {
      input.focus();
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const cmd = input.value;
        this.executeCommand(cmd);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.history.length > 0 && this.historyIndex > 0) {
          this.historyIndex--;
          input.value = this.history[this.historyIndex];
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.historyIndex < this.history.length - 1) {
          this.historyIndex++;
          input.value = this.history[this.historyIndex];
        } else {
          this.historyIndex = this.history.length;
          input.value = '';
        }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        this.handleTabCompletion(input);
      } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        this.cmdClear();
      } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        this.writeOutput(`^C`);
        this.prompt();
      }
    });
  }
}

window.TerminalApp = TerminalApp;
