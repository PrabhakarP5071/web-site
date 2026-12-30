/**
 * MyDesk - Electron Main Process
 * -------------------------------
 * This is the desktop shell for the Windows application.
 * It launches the FastAPI backend as a child process and
 * opens the built frontend in an Electron window.
 */
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const BACKEND_PORT = 8599; // Use a non-default port to avoid conflicts
const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;

let mainWindow = null;
let backendProcess = null;

// Tracks whether the backend is ready to accept requests
let backendReady = false;

/**
 * Resolve the path to the Python executable.
 * In development, we use the system python. In production (packaged),
 * we look for python next to the app or use the system python.
 */
function resolvePython() {
  // Allow override via env var
  if (process.env.CAMPUSSPHERE_PYTHON) {
    return process.env.CAMPUSSPHERE_PYTHON;
  }

  // In a packaged app, python may be bundled alongside
  const bundledPython = path.join(process.resourcesPath, 'python', 'python.exe');
  if (app.isPackaged && fs.existsSync(bundledPython)) {
    return bundledPython;
  }

  // Fall back to system python
  return 'python';
}

/**
 * Resolve the backend directory.
 * In dev: <project>/backend
 * In packaged: resources/backend
 */
function resolveBackendDir() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'backend');
  }
  return path.join(__dirname, '..', 'backend');
}

/**
 * Resolve the frontend dist directory.
 * In dev: <project>/frontend/dist
 * In packaged: resources/frontend-dist
 */
function resolveFrontendDir() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'frontend-dist');
  }
  return path.join(__dirname, '..', 'frontend', 'dist');
}

/**
 * Wait for the backend to respond to /api/health.
 */
function waitForBackend(timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      const req = http.get(`${BACKEND_URL}/api/health`, (res) => {
        res.resume();
        if (res.statusCode === 200) {
          backendReady = true;
          resolve();
        } else {
          retry();
        }
      });
      req.on('error', retry);
      req.setTimeout(2000, () => {
        req.destroy();
        retry();
      });
    };

    const retry = () => {
      if (Date.now() - start > timeoutMs) {
        reject(new Error('Backend failed to start within timeout'));
        return;
      }
      setTimeout(check, 1000);
    };

    check();
  });
}

/**
 * Start the FastAPI backend as a child process.
 */
function startBackend() {
  const python = resolvePython();
  const backendDir = resolveBackendDir();

  console.log(`[MyDesk] Starting backend with: ${python}`);
  console.log(`[MyDesk] Backend dir: ${backendDir}`);

  const args = [
    '-m',
    'uvicorn',
    'app.main:app',
    '--host',
    '127.0.0.1',
    '--port',
    String(BACKEND_PORT),
    '--log-level',
    'info',
  ];

  // Add the backend dir to PYTHONPATH so `app` package is importable
  const env = {
    ...process.env,
    PYTHONPATH: backendDir,
    CAMPUSSPHERE_DESKTOP: '1',
  };

  backendProcess = spawn(python, args, {
    cwd: backendDir,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  backendProcess.stdout.on('data', (data) => {
    console.log(`[backend] ${data.toString().trim()}`);
  });

  backendProcess.stderr.on('data', (data) => {
    console.error(`[backend-err] ${data.toString().trim()}`);
  });

  backendProcess.on('exit', (code, signal) => {
    console.log(`[MyDesk] Backend exited with code ${code} (${signal})`);
    backendProcess = null;
  });

  backendProcess.on('error', (err) => {
    console.error('[MyDesk] Failed to start backend:', err.message);
  });
}

/**
 * Create the main Electron window.
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'MyDesk',
    backgroundColor: '#0f172a',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Remove the default menu
  mainWindow.setMenuBarVisibility(false);

  // Load the frontend
  const frontendDir = resolveFrontendDir();
  const indexHtml = path.join(frontendDir, 'index.html');

  if (fs.existsSync(indexHtml)) {
    mainWindow.loadFile(indexHtml);
  } else {
    // Fallback: show a message if frontend isn't built
    mainWindow.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(
        `<html><body style="background:#0f172a;color:#fff;font-family:sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;text-align:center">
          <div>
            <h1>MyDesk</h1>
            <p>Frontend build not found. Please run <code>npm run build</code> in the frontend folder first.</p>
          </div>
        </body></html>`
      )}`
    );
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/**
 * App lifecycle
 */
app.whenReady().then(async () => {
  // Start the backend
  startBackend();

  // Wait for backend to be ready before showing the window
  try {
    await waitForBackend();
    console.log('[MyDesk] Backend is ready.');
  } catch (err) {
    console.error('[MyDesk] Backend not ready:', err.message);
    // Continue anyway - the frontend will show connection errors
  }

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// IPC: expose backend status to renderer
ipcMain.handle('backend-status', () => ({
  ready: backendReady,
  url: BACKEND_URL,
}));

// Quit the app and kill the backend process
app.on('before-quit', () => {
  if (backendProcess) {
    console.log('[MyDesk] Stopping backend...');
    backendProcess.kill();
    backendProcess = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});