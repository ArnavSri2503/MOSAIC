# MOSAIC — A Miniature Desktop Environment

**MOSAIC** is a complete, self-contained desktop operating environment running natively in the browser. It recreates the tactile experience of a modern desktop computer with movable application windows, an edge-snapping window manager, a taskbar with live tray widgets, a hierarchical virtual file system, an application launcher, and five functional built-in applications.

---

## 1. Running Instructions

MOSAIC is built with pure web technologies (HTML5, CSS3, Vanilla ES6+ JavaScript) and has **zero external frameworks, backend dependencies, or npm build steps**.

### Option A: Local Static Server (Recommended)
You can serve the directory using any static web server:

```bash
# Using Python 3
python -m http.server 8000

# Or using Node.js / npx
npx serve .
```

Then open your browser at `http://localhost:8000` (or the port specified).

### Option B: Direct Browser Open
Because MOSAIC uses modern IndexedDB for persistent file storage and standard web APIs, you can open `index.html` directly in modern versions of Google Chrome, Microsoft Edge, Firefox, or Safari.

---

## 2. Architecture & Design

MOSAIC adheres to a decoupled, modular architecture where the shell, window manager, application supervisor, virtual file system, and applications operate independently:

```text
MOSAIC/
├── index.html                   # Shell DOM markup and script loading
├── css/
│   ├── desktop.css              # Desktop styling, themes, taskbar, start menu, toasts
│   ├── windows.css              # Window frames, controls, 8-way resize, snapping, Alt+Tab
│   └── applications.css         # UI styles for all 5 built-in apps
├── js/
│   ├── filesystem.js            # Virtual File System (VFS) backed by IndexedDB
│   ├── settings.js              # Persistence manager for preferences and themes
│   ├── windowManager.js         # Window lifecycle, stacking, dragging, snapping, switcher
│   ├── applicationManager.js    # Application registry and launch supervisor
│   ├── desktop.js               # Desktop icons, selection box, context menus, modals
│   ├── taskbar.js               # Start menu, pinned/running items, system tray, clock
│   ├── main.js                  # System bootstrap and initialization
│   └── applications/
│       ├── fileManager.js       # File explorer with breadcrumbs, grid/list, upload
│       ├── textEditor.js        # Multi-tab editor with markdown preview & JSON syntax
│       ├── calculator.js        # Arithmetic calculator with history flyout
│       ├── terminal.js          # Interactive UNIX shell synced with VFS
│       └── settingsApp.js       # Appearance, themes, wallpapers, and reset controls
└── README.md
```

### Component Interaction Flow
1. **Bootstrapping (`main.js`)**:
   - Initializes `settings` and applies user theme/wallpaper/scaling to the root DOM.
   - Initializes `vfs` which loads nodes from IndexedDB (or seeds default files on first run).
   - Initializes `windowManager` attached to `#window-layer`.
   - Registers all built-in applications in `appManager`.
   - Mounts the `desktop` and `taskbar` shells.
2. **Reactivity & Event Bus**:
   - `vfs` emits `'change'` events on file creation, modification, deletion, or moves.
   - `fileManager`, `terminal`, and `desktop` listen to `'change'` to update their views in real time.
   - `windowManager` emits `'window-created'`, `'window-focused'`, `'window-closed'`, and `'window-minimized'` events, keeping `taskbar` running indicators synchronized.

---

## 3. Window Manager (`windowManager.js`)

The Window Manager coordinates all window interactions:

- **Window Lifecycle**:
  - `createWindow(options)` instantiates a `WindowInstance` with custom dimensions, title, and SVG icon.
  - `closeWindow(id)` executes the app's `onBeforeClose()` hook (prompting if unsaved work exists), invokes `appInstance.destroy()`, and removes DOM nodes and listeners.
- **Stacking & Z-Index**:
  - Windows stack dynamically using an incrementing z-index tracker (`zIndexCounter`).
  - Clicking any element inside a window raises it to active foreground status and styles it with active glow and titlebar highlights.
- **Dragging with Edge Snapping**:
  - Windows can be repositioned smoothly across the desktop viewport.
  - Windows cannot be permanently dragged off-screen (titlebar bounds are strictly enforced).
  - Dragging near the screen edges displays a translucent snap indicator:
    - **Left edge**: Snaps to left 50% split.
    - **Right edge**: Snaps to right 50% split.
    - **Top edge**: Maximizes to full screen.
  - Dragging a maximized or snapped window automatically restores its floating geometry centered on the pointer.
- **8-Way Resizing**:
  - Interactive handles on North, South, East, West, North-East, North-West, South-East, and South-West edges.
  - Enforces minimum width and height constraints.
- **Alt + Tab Application Switcher**:
  - Pressing `Alt + Tab` brings up an overlay displaying all running applications.
  - Releasing `Alt` focuses the selected window and restores it if minimized.

---

## 4. Virtual File System (`filesystem.js`)

MOSAIC contains an in-browser hierarchical file system backed by IndexedDB (`MOSAIC_VFS_DB`):

- **Data Model**:
  ```javascript
  {
    id: "node_...",
    parentId: "dir-desktop",
    name: "Welcome.md",
    type: "file" | "directory",
    content: "...",
    mimeType: "text/markdown",
    size: 1420,
    createdAt: 1731170000000,
    updatedAt: 1731170000000
  }
  ```
- **Guarantees & Safeguards**:
  - Root directory (`/`) cannot be deleted or moved.
  - Unique names within the same directory.
  - Directories cannot be moved into themselves or their own subdirectories.
  - Full path resolution (`/`, `..`, `.`, `~`, relative and absolute paths).
  - Shared in-memory node map with automatic IndexedDB write-through persistence.
- **Live Synchronization**:
  - The VFS operates as an event emitter.
  - When a file is created or edited in `terminal` via `echo "hello" > test.txt` or `touch demo.md`, it appears immediately in `fileManager` and on the desktop!

---

## 5. Built-in Applications

| Application | Features |
|---|---|
| **File Manager** | Breadcrumbs, back/forward/up navigation, search, grid/list view toggles, sort by name/size/date/type, create folders/files, rename, delete, cut/copy/paste, and computer file/image import. |
| **Text Editor** | Multi-tab document editing, live line numbering, word/character counting, find & replace bar, markdown rendering preview, JSON syntax highlighting & beautifier, and unsaved changes safety prompt. |
| **Calculator** | Standard arithmetic (`+`, `−`, `×`, `÷`), percentage, decimal, negation (`±`), clear, backspace, full keyboard input, and calculation history flyout. |
| **Terminal** | Simulated UNIX shell with `help`, `clear`, `pwd`, `ls [-l -a]`, `cd`, `mkdir`, `touch`, `cat`, `echo` (with `>` and `>>` file redirection), `rm [-r]`, `tree`, `cp`, `mv`, `whoami`, `date`, `history`, arrow history navigation, and tab autocompletion. |
| **Settings** | Dark and Light theme switcher, 5 built-in wallpapers + custom wallpaper upload, display scaling (85%–125%), taskbar position toggle (bottom/top), desktop icon snapping, and VFS reset controls. |

---

## 6. Keyboard Shortcuts Cheat Sheet

| Shortcut | Description |
|---|---|
| **Alt + Tab** | Open application switcher and cycle open windows |
| **Escape** | Dismiss menus, Start launcher, notifications, and dialogs |
| **Ctrl + S** | Save active document in Text Editor |
| **Ctrl + F** | Open Find & Replace bar in Text Editor |
| **Ctrl + N** | Open new document tab in Text Editor |
| **Ctrl + Shift + N** | Create new folder in File Manager |
| **Delete** | Delete selected file or desktop icon |

---

## 7. Adding Future Applications

Adding a new application to MOSAIC is straightforward thanks to `ApplicationManager`:

1. **Create the Application Class** (e.g., `js/applications/paintApp.js`):
   ```javascript
   class PaintApp {
     constructor(windowInstance, args) {
       this.win = windowInstance;
     }

     init() {
       this.win.setTitle('Paint');
       const body = this.win.getBody();
       body.innerHTML = `<canvas id="paint-canvas"></canvas>`;
       // bind canvas drawing logic...
     }

     destroy() {
       // clean up event listeners
     }
   }
   window.PaintApp = PaintApp;
   ```

2. **Register in `applicationManager.js`**:
   ```javascript
   this.register({
     id: 'paint',
     name: 'Paint',
     category: 'Accessories',
     description: 'Simple digital painting application',
     singleton: false,
     defaultSize: { width: 600, height: 400 },
     minSize: { width: 320, height: 240 },
     iconHtml: `<svg ...>...</svg>`,
     createInstance: (win, args) => new window.PaintApp(win, args)
   });
   ```

3. **Include the script in `index.html`**:
   ```html
   <script src="js/applications/paintApp.js"></script>
   ```

Your app will automatically appear in the Start Menu, search results, recent applications list, and can be pinned to the taskbar!
