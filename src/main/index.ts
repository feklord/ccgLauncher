import { app, BrowserWindow, dialog, shell } from 'electron';
import { join } from 'node:path';
import { IpcChannels } from '../shared/ipc';
import { registerIpcHandlers } from './ipc';
import { LibraryStore } from './library-store';
import { isAppUrl, isSafeExternalUrl } from './security';
import { SessionManager } from './session-manager';
import { SessionStore } from './session-store';
import { SettingsStore } from './settings-store';

let mainWindow: BrowserWindow | null = null;
let sessions: SessionManager | null = null;

function openMainWindow(manager: SessionManager): void {
  mainWindow = createMainWindow();
  manager.attach(mainWindow);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: 'ccgLauncher',
    backgroundColor: '#12141a',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      // A UI do app nunca usa <webview>; jogos serão WebContentsView no main.
      webviewTag: false,
    },
  });

  win.once('ready-to-show', () => win.show());

  // A janela privilegiada nunca navega para fora da própria UI.
  win.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault();
      if (isSafeExternalUrl(url)) void shell.openExternal(url);
    }
  });

  // Nenhum popup na janela privilegiada; links http(s) vão para o navegador padrão.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });

  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'));
  }

  return win;
}

// Uma única instância: abrir de novo só traz a janela existente para frente.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  void app.whenReady().then(() => {
    let manager: SessionManager;
    let settings: SettingsStore;
    try {
      const dataDir = app.getPath('userData');
      const library = new LibraryStore(join(dataDir, 'library.json'));
      const store = new SessionStore(join(dataDir, 'sessions.json'));
      manager = new SessionManager(store, library, (list) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send(IpcChannels.sessionsChanged, list);
        }
      });
      settings = new SettingsStore(join(dataDir, 'settings.json'));
      manager.purgeDeleted();
      registerIpcHandlers(library, store, manager, settings);
    } catch (error) {
      dialog.showErrorBox(
        'ccgLauncher',
        `Não foi possível ler os dados salvos. Nada foi alterado.\n\n${String(error)}`,
      );
      app.quit();
      return;
    }
    sessions = manager;
    openMainWindow(manager);
    try {
      manager.restore(settings.get().restore);
    } catch (error) {
      console.error('Não foi possível reabrir as sessões', error);
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) openMainWindow(manager);
    });
  });

  // Antes de sair, garante que cookies e local storage das sessões foram gravados.
  let flushed = false;
  app.on('before-quit', (event) => {
    if (flushed || !sessions) return;
    event.preventDefault();
    void sessions
      .flush()
      .catch((error: unknown) => console.error('Falha ao gravar dados das sessões', error))
      .finally(() => {
        flushed = true;
        app.quit();
      });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
