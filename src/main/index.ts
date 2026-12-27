import { app, BrowserWindow, dialog, shell, type Tray } from 'electron';
import { join } from 'node:path';
import { IpcChannels } from '../shared/ipc';
import { ActivityLog } from './activity-log';
import { faviconFrom } from './favicon';
import { applyAppTheme } from './app-theme';
import { registerIpcHandlers } from './ipc';
import { themeIconPath, themeImage } from './theme-icons';
import { LibraryStore } from './library-store';
import { createLogger } from './logger';
import { releaseIdleMemory } from './memory-release';
import { applyMemoryMode } from './memory-mode';
import { showNotice } from './notifications';
import { isAppUrl, isSafeExternalUrl } from './security';
import { SessionManager, type ManagerOptions } from './session-manager';
import { SessionStore } from './session-store';
import { SettingsStore } from './settings-store';
import { watchShortcuts } from './shortcuts';
import { DEFAULT_SETTINGS } from '../shared/settings';
import type { TabShortcut } from '../shared/tabs';
import { APP_ID, type ThemeName } from '../shared/theme';
import { createTray } from './tray';
import { createUpdates, type Updates } from './updates';
import { windowColors } from './window-theme';

let mainWindow: BrowserWindow | null = null;
let sessions: SessionManager | null = null;
/** Referência global: sem ela o ícone da bandeja é coletado e some. */
let tray: Tray | null = null;
/** true quando o usuário (ou o sistema) pediu para encerrar de verdade. */
let quitting = false;
let trayNoticeShown = false;

function showMainWindow(): void {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function sendShortcut(shortcut: TabShortcut): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  // A aba que tinha o teclado pode sair da tela: o foco volta para a interface.
  mainWindow.webContents.focus();
  mainWindow.webContents.send(IpcChannels.sessionsShortcut, shortcut);
}

function openMainWindow(manager: SessionManager, settings: SettingsStore): void {
  const win = createMainWindow(settings.get().theme);
  mainWindow = win;
  manager.attach(win);
  watchShortcuts(win.webContents, sendShortcut);
  win.on('close', (event) => {
    // Sem bandeja não há como reabrir: nesse caso fecha de verdade.
    if (!quitting && tray && !settings.get().closeChosen) {
      event.preventDefault();
      void askOnClose(win, settings);
      return;
    }
    if (!quitting && tray && settings.get().closeAction === 'tray') {
      event.preventDefault();
      win.hide();
      announceTray();
      return;
    }
    manager.detach();
  });
  // Desligar ou sair do Windows não passa por 'before-quit'.
  win.on('session-end', () => void manager.flush());
  win.on('closed', () => {
    mainWindow = null;
  });
}

let asking = false;

/** Primeira vez no X: o usuário escolhe, e a escolha fica salva. */
async function askOnClose(win: BrowserWindow, settings: SettingsStore): Promise<void> {
  if (asking) return;
  asking = true;
  try {
    // Diálogo nativo: aparece por cima das páginas dos jogos.
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      title: 'ccgLauncher',
      message: 'Minimizar ou fechar o app?',
      detail:
        'Na bandeja, as sessões continuam rodando. Dá para mudar depois em Configurações > Geral.',
      buttons: ['Minimizar para a bandeja', 'Fechar o app', 'Cancelar'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });
    if (response === 0) {
      settings.setCloseAction('tray');
      win.hide();
    } else if (response === 1) {
      settings.setCloseAction('quit');
      app.quit();
    }
  } finally {
    asking = false;
  }
}

/** Na primeira vez em que a janela some, avisa onde o app foi parar. */
function announceTray(): void {
  if (trayNoticeShown || process.platform !== 'win32') return;
  trayNoticeShown = true;
  tray?.displayBalloon({
    title: 'ccgLauncher continua aberto',
    content: 'As sessões seguem rodando. Para encerrar, clique com o botão direito no ícone.',
  });
}

function createMainWindow(theme: ThemeName): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: 'ccgLauncher',
    ...windowColors(theme),
    icon: themeImage(theme),
    autoHideMenuBar: true,
    // Sem a barra de título do sistema: as abas ocupam o topo, como num navegador. Os botões de
    // minimizar, maximizar e fechar continuam nativos, desenhados sobre o canto da interface.
    titleBarStyle: 'hidden',
    // No macOS os botões ficam à esquerda, sobre o alto do menu lateral.
    trafficLightPosition: { x: 6, y: 16 },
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
  app.on('second-instance', showMainWindow);

  // Identidade no Windows: agrupa na barra de tarefas e assina os avisos da bandeja.
  app.setAppUserModelId(APP_ID);

  // true depois que cookies e local storage das sessões foram gravados.
  let flushed = false;

  // A economia de memória precisa ser decidida antes de o app ficar pronto.
  const settingsFile = join(app.getPath('userData'), 'settings.json');
  let earlySettings: SettingsStore | null = null;
  try {
    earlySettings = new SettingsStore(settingsFile);
  } catch {
    // O erro é mostrado ao usuário mais abaixo, quando já dá para abrir um aviso.
  }
  const memoryMode = (earlySettings?.get() ?? DEFAULT_SETTINGS).memoryMode;
  applyMemoryMode(memoryMode);

  void app.whenReady().then(() => {
    const dataDir = app.getPath('userData');
    const logDir = join(dataDir, 'logs');
    const log = createLogger(logDir);
    log(`app iniciado, versao ${app.getVersion()}`);
    // 'Monitor' só observa: não muda o que o Electron faz depois do erro.
    process.on('uncaughtExceptionMonitor', (error) => log(`erro nao tratado: ${error.stack}`));
    app.on('child-process-gone', (_event, details) =>
      log(`processo encerrado: ${details.type} (${details.reason})`),
    );

    let manager: SessionManager;
    let settings: SettingsStore;
    let updates: Updates;
    try {
      const library = new LibraryStore(join(dataDir, 'library.json'));
      const store = new SessionStore(join(dataDir, 'sessions.json'));
      const preferences = earlySettings ?? new SettingsStore(settingsFile);
      settings = preferences;
      const activity = new ActivityLog(join(dataDir, 'activity.json'));
      // Se o app for encerrado à força, perde no máximo um minuto de contagem.
      setInterval(() => activity.flush(Date.now()), 60_000).unref();
      const options: ManagerOptions = {
        onChange: (list) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send(IpcChannels.sessionsChanged, list);
          }
        },
        autoRecover: () => preferences.get().autoRecover,
        log,
        releaseMemory: () => {
          if (!mainWindow || mainWindow.isDestroyed()) return;
          void releaseIdleMemory(mainWindow.webContents).catch((error: unknown) =>
            log(`nao foi possivel soltar memoria: ${String(error)}`),
          );
        },
        watchKeys: (contents) => watchShortcuts(contents, sendShortcut),
        iconFound: (gameId, ses, urls) => {
          void faviconFrom(ses, urls)
            .then((icon) => {
              if (!icon || !library.setIconIfMissing(gameId, icon)) return;
              if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send(IpcChannels.libraryChanged, library.list());
              }
            })
            .catch((error: unknown) => log(`nao foi possivel salvar o icone: ${String(error)}`));
        },
        recovered: (id, seconds) => {
          if (!mainWindow || mainWindow.isDestroyed()) return;
          mainWindow.webContents.send(IpcChannels.sessionsRecovered, { id, seconds });
          const saved = store.get(id);
          const game = library.list().find((g) => g.id === saved?.gameId);
          if (!saved || !game?.notifications || mainWindow.isFocused()) return;
          showNotice(`${saved.name} voltou sozinha`, `${game.name}: fora por ${seconds} s.`, () => {
            showMainWindow();
            mainWindow?.webContents.send(IpcChannels.sessionsReveal, id);
          });
        },
        needsAttention: (id, title, body) => {
          // Com a janela em uso, o aviso na própria tela basta.
          if (mainWindow?.isFocused()) return;
          showNotice(title, body, () => {
            showMainWindow();
            mainWindow?.webContents.send(IpcChannels.sessionsReveal, id);
          });
        },
      };
      manager = new SessionManager(store, library, options, activity);
      manager.purgeDeleted();
      updates = createUpdates({
        log,
        onChange: (state) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send(IpcChannels.updatesChanged, state);
          }
        },
        prepareInstall: async () => {
          quitting = true;
          await manager.flush();
          flushed = true;
        },
      });
      registerIpcHandlers(
        library,
        store,
        activity,
        manager,
        settings,
        logDir,
        memoryMode,
        updates,
        (theme) => applyAppTheme(theme, mainWindow, tray, log, true),
      );
    } catch (error) {
      dialog.showErrorBox(
        'ccgLauncher',
        `Não foi possível ler os dados salvos. Nada foi alterado.\n\n${String(error)}`,
      );
      app.quit();
      return;
    }
    sessions = manager;
    try {
      const icon = themeIconPath(
        settings.get().theme,
        process.platform === 'win32' ? 'ico' : 'png',
      );
      tray = createTray(icon, showMainWindow, () => app.quit());
    } catch (error) {
      log(`nao foi possivel criar o icone da bandeja: ${String(error)}`);
    }
    openMainWindow(manager, settings);
    // Reaplica a cada abertura: uma atualização pode recriar os atalhos com o ícone original.
    applyAppTheme(settings.get().theme, mainWindow, tray, log);
    updates.start();
    try {
      manager.restore(settings.get().restore);
    } catch (error) {
      log(`nao foi possivel reabrir as sessoes: ${String(error)}`);
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) openMainWindow(manager, settings);
      else showMainWindow();
    });
  });

  // Antes de sair, garante que cookies e local storage das sessões foram gravados.
  app.on('before-quit', (event) => {
    quitting = true;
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

  // Quem escolheu ficar na bandeja só esconde a janela; fechar de verdade encerra, também no macOS.
  app.on('window-all-closed', () => app.quit());
}
