/**
 * Nexora AI Desktop — Electron Main Process Entrypoint
 * - Squirrel.Windows install/update/uninstall handling + Linux .deb/.tar.gz support
 * - Single-instance lock
 * - Sandboxed pure-black BrowserWindow (#000000) with contextIsolation, no nodeIntegration, strict CSP
 * - Permission & device lockdown (blocks camera, mic, geolocation, USB/HID/Serial, webviews)
 * - Cross-platform SHA-256 verified auto-updater (Windows & Linux)
 * - Local SQLite stored strictly in OS app-data (`app.getPath('userData')`), outside install dir
 */
import path from 'node:path';
import { app, BrowserWindow, Menu, nativeImage, powerMonitor, safeStorage, screen, session, shell, Tray } from 'electron';
import { AntigravityAcpAdapter } from './adapters/antigravity';
import { ClaudeCodeAdapter, CodexCliAdapter, OpenAiCompatibleAdapter } from './adapters/cli-agents';
import { ColabIntegrationService } from './adapters/colab';
import { DirectProviderAdapter } from './adapters/providers';
import { T3Adapter } from './adapters/t3';
import { DesktopDatabase } from './db';
import { registerIpcHandlers } from './ipc';
import { SecretStore } from './secrets';
import { BusinessService } from './services/business';
import { OrchestratorService } from './services/orchestrator';
import { AutoUpdaterService } from './services/updater';
import { UsageService } from './services/usage';
import { handleSquirrelEvent } from './squirrel';

declare const __NEXORA_DESKTOP_VERSION__: string | undefined;
const PRODUCT_VERSION =
  typeof __NEXORA_DESKTOP_VERSION__ === 'string' ? __NEXORA_DESKTOP_VERSION__ : app.getVersion();

// Laptop-friendly memory budget: cap V8 heap cleanly so 4 GB / 8 GB laptops stay fast and cool
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=512');

// 1. Handle Squirrel.Windows lifecycle events immediately before creating any window
if (handleSquirrelEvent(process.argv)) {
  app.quit();
}

// 2. Enforce single-instance desktop application
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let db: DesktopDatabase | null = null;
let updater: AutoUpdaterService | null = null;
let colabSvc: ColabIntegrationService | null = null;
let isQuitting = false;

function resolveAsset(rel: string): string {
  return path.resolve(__dirname, '..', '..', rel);
}

function createWindow(): BrowserWindow {
  const iconPath = resolveAsset(path.join('assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'));
  const workArea = screen.getPrimaryDisplay().workAreaSize;
  const winWidth = Math.min(1260, Math.max(860, Math.floor(workArea.width * 0.92)));
  const winHeight = Math.min(800, Math.max(540, Math.floor(workArea.height * 0.90)));

  const win = new BrowserWindow({
    width: winWidth,
    height: winHeight,
    minWidth: Math.min(840, workArea.width),
    minHeight: Math.min(520, workArea.height),
    center: true,
    title: `Nexora AI Desktop · v${PRODUCT_VERSION}`,
    backgroundColor: '#000000',
    icon: iconPath,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.resolve(__dirname, '..', 'preload', 'index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: true,
      allowRunningInsecureContent: false,
      devTools: !app.isPackaged || process.env.NEXORA_DEVTOOLS === '1',
    },
  });

  // Block navigation away from local packaged UI, deny popups, and block webview tags
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });
  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (!targetUrl.startsWith('file://')) {
      event.preventDefault();
    }
  });

  win.once('ready-to-show', () => {
    win.show();
    // Optional automated smoke exit flag for headless installer verification ONLY (never set by end users)
    if (process.env.NEXORA_SMOKE_EXIT_MS) {
      const ms = Math.max(500, Math.min(10000, Number(process.env.NEXORA_SMOKE_EXIT_MS) || 1500));
      setTimeout(() => {
        isQuitting = true;
        app.quit();
      }, ms);
    }
  });

  win.on('close', (event) => {
    const ws = db?.listWorkspaces()[0];
    if (!isQuitting && ws?.minimizeToTray && tray) {
      event.preventDefault();
      win.hide();
    }
  });

  win.on('closed', () => {
    mainWindow = null;
  });

  void win.loadFile(path.resolve(__dirname, '..', 'renderer', 'index.html'));
  return win;
}

function createTray(): void {
  try {
    const iconPath = resolveAsset(path.join('assets', 'icon.png'));
    const img = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip(`Nexora AI Desktop v${PRODUCT_VERSION}`);
    const menu = Menu.buildFromTemplate([
      {
        label: 'Open Nexora AI Desktop',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          } else {
            mainWindow = createWindow();
          }
        },
      },
      {
        label: 'Check for Updates',
        click: () => {
          void updater?.checkForUpdates(false);
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      { type: 'separator' },
      {
        label: 'Quit Nexora AI Desktop',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(menu);
    tray.on('double-click', () => {
      mainWindow?.show();
      mainWindow?.focus();
    });
  } catch {
    tray = null;
  }
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  // Enforce strict CSP on all renderer responses
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'",
        ],
      },
    });
  });

  // Strict permission & hardware device lockdown
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.setDevicePermissionHandler(() => false);

  const userDataDir = process.env.NEXORA_USER_DATA_OVERRIDE || app.getPath('userData');
  const dbPath = path.join(userDataDir, 'nexora-desktop.db');
  db = new DesktopDatabase(dbPath, true);

  const secrets = new SecretStore(db, safeStorage);
  const usage = new UsageService(db);
  const business = new BusinessService(db);
  const orchestrator = new OrchestratorService(db, business, usage, secrets);
  const colab = new ColabIntegrationService(db, usage);
  colabSvc = colab;
  const t3 = new T3Adapter(db, secrets);
  const antigravity = new AntigravityAcpAdapter();
  const claudeCode = new ClaudeCodeAdapter();
  const codexCli = new CodexCliAdapter();
  const openaiCompatible = new OpenAiCompatibleAdapter(secrets);
  const providers = {
    gemini_api: new DirectProviderAdapter('gemini_api', secrets),
    openai_api: new DirectProviderAdapter('openai_api', secrets),
    anthropic_api: new DirectProviderAdapter('anthropic_api', secrets),
    local_ollama: new DirectProviderAdapter('local_ollama', secrets),
  };

  orchestrator.registerAdapter(t3);
  orchestrator.registerAdapter(antigravity);
  orchestrator.registerAdapter(claudeCode);
  orchestrator.registerAdapter(codexCli);
  orchestrator.registerAdapter(openaiCompatible);
  orchestrator.registerAdapter(providers.gemini_api);
  orchestrator.registerAdapter(providers.openai_api);
  orchestrator.registerAdapter(providers.anthropic_api);
  orchestrator.registerAdapter(providers.local_ollama);

  updater = new AutoUpdaterService({
    currentVersion: PRODUCT_VERSION,
    updatesDir: path.join(userDataDir, 'updates'),
    shouldSkipBackgroundCheck: () => {
      try {
        return powerMonitor.isOnBatteryPower();
      } catch {
        return false;
      }
    },
    onStateChange: (state) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('nexora:updater:state', state);
      }
    },
    onQuitForInstall: () => {
      isQuitting = true;
      setTimeout(() => app.quit(), 400);
    },
    onRevealPath: (filePath) => {
      try {
        shell.showItemInFolder(filePath);
      } catch {
        // Headless Linux fallback
      }
    },
  });

  registerIpcHandlers({
    db,
    secrets,
    usage,
    business,
    orchestrator,
    colab,
    t3,
    antigravity,
    claudeCode,
    codexCli,
    openaiCompatible,
    providers,
    updater,
    productVersion: PRODUCT_VERSION,
    getMainWindow: () => mainWindow,
  });

  mainWindow = createWindow();
  createTray();

  // Start automatic verified update checks in background (offline-safe, non-blocking)
  if (!process.env.NEXORA_SMOKE_EXIT_MS) {
    updater.startBackgroundChecks();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  updater?.stop();
  colabSvc?.disconnect();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    updater?.stop();
    db?.close();
    db = null;
    app.quit();
  }
});
