/**
 * MOSAIC - Desktop Environment Entry Point
 * Bootstraps the VFS, Settings, Application Manager, Window Manager,
 * Desktop Shell, and Taskbar.
 */

document.addEventListener('DOMContentLoaded', async () => {
  try {
    // 1. Initialize Settings and apply them to the DOM
    window.settings.applyAll();

    // 2. Initialize Virtual File System
    await window.vfs.init();

    // 3. Initialize Window Manager
    const windowLayer = document.getElementById('window-layer');
    window.windowManager.init(windowLayer);

    // 4. Initialize Application Manager (Registers all built-in apps)
    window.appManager.init();

    // 5. Initialize Desktop Shell
    window.desktop.init();

    // 6. Initialize Taskbar
    const taskbarContainer = document.getElementById('mosaic-taskbar');
    window.taskbar.init(taskbarContainer);

    // 7. Check first run / welcome notification
    const firstRunKey = 'MOSAIC_FIRST_RUN_COMPLETED';
    if (!localStorage.getItem(firstRunKey)) {
      localStorage.setItem(firstRunKey, 'true');
      window.desktop.showToast(
        'Welcome to MOSAIC',
        'Your miniature desktop environment is ready. Click Start or double-click icons to begin.',
        'success'
      );

      // Auto-open Welcome.md in Text Editor on first run
      setTimeout(() => {
        window.appManager.launch('textEditor', { path: '/Desktop/Welcome.md' });
      }, 400);
    } else {
      window.desktop.showToast(
        'MOSAIC Ready',
        'System initialized. Virtual File System mounted.',
        'info'
      );
    }

    console.log('%c MOSAIC Desktop Environment Online ', 'background: #1e293b; color: #38bdf8; font-weight: bold; padding: 4px 8px; border-radius: 4px;');
  } catch (err) {
    console.error('Fatal initialization error in MOSAIC:', err);
    alert('Failed to initialize MOSAIC environment: ' + err.message);
  }
});
