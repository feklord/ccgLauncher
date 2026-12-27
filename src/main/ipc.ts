import { app, BrowserWindow, clipboard, ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import { mkdirSync } from 'node:fs';
import { release } from 'node:os';
import { AUDIO_GET } from '../shared/audio';
import { environmentText, isFeedbackKind, issueUrl } from '../shared/feedback';
import { exportBackup, importBackup } from './backup-files';
import {
  IpcChannels,
  type AppInfo,
  type LibrarySnapshot,
  type SaveGameResponse,
  type SessionsSnapshot,
} from '../shared/ipc';
import { parseBounds } from '../shared/session';
import type { MemoryMode } from '../shared/settings';
import type { ThemeName } from '../shared/theme';
import { pickIcon } from './icon';
import type { ActivityLog } from './activity-log';
import type { LibraryStore, SaveResult } from './library-store';
import { restartApp } from './memory-mode';
import { isAppUrl } from './security';
import type { SessionManager } from './session-manager';
import type { SessionStore } from './session-store';
import type { SettingsStore } from './settings-store';
import type { Updates } from './updates';

/**
 * Todo handler passa por aqui: só a UI do app pode chamar o main.
 * Páginas de jogos (outras origens) são recusadas.
 */
function handle<T>(
  channel: string,
  listener: (event: IpcMainInvokeEvent, ...args: unknown[]) => T,
): void {
  ipcMain.handle(channel, (event, ...args: unknown[]) => {
    const url = event.senderFrame?.url;
    if (!url || !isAppUrl(url)) {
      throw new Error('IPC recusado: remetente não confiável');
    }
    return listener(event, ...args);
  });
}

export function registerIpcHandlers(
  library: LibraryStore,
  sessionStore: SessionStore,
  activity: ActivityLog,
  sessions: SessionManager,
  settings: SettingsStore,
  logDir: string,
  activeMemoryMode: MemoryMode,
  updates: Updates,
  themeChanged: (theme: ThemeName) => void,
): void {
  handle(IpcChannels.getAppInfo, (): AppInfo => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  }));

  const save = (operation: () => SaveResult): SaveGameResponse => {
    try {
      const result = operation();
      if (result.ok) return { ok: true, games: library.list() };
      if ('notFound' in result) {
        return { ok: false, errors: {}, message: 'Este jogo não existe mais.' };
      }
      return { ok: false, errors: result.errors };
    } catch (error) {
      console.error('Falha ao salvar a biblioteca', error);
      return { ok: false, errors: {}, message: 'Não foi possível salvar no disco.' };
    }
  };

  handle(IpcChannels.libraryList, (): LibrarySnapshot => ({
    games: library.list(),
    warning: library.warning,
  }));
  handle(IpcChannels.libraryAdd, (_event, input) => save(() => library.add(input)));
  handle(IpcChannels.libraryUpdate, (_event, id, input) => save(() => library.update(id, input)));
  handle(IpcChannels.libraryRemove, async (_event, id) => {
    // Remover o jogo apaga também as sessões (e logins) dele.
    await sessions.deleteByGame(id);
    library.remove(id);
    return library.list();
  });
  handle(IpcChannels.libraryPickIcon, (event) => pickIcon(event));

  handle(IpcChannels.sessionsList, (): SessionsSnapshot => ({
    sessions: sessions.list(),
    restoredId: sessions.restoredId(),
    warning: sessionStore.warning,
  }));
  handle(IpcChannels.sessionsCreate, (_event, gameId, name) => sessions.create(gameId, name));
  handle(IpcChannels.sessionsOpen, (_event, id) => sessions.openSession(id));
  handle(IpcChannels.sessionsClose, (_event, id) => sessions.close(id));
  handle(IpcChannels.sessionsReload, (_event, id) => sessions.reload(id));
  handle(IpcChannels.sessionsRename, (_event, id, name) => sessions.rename(id, name));
  handle(IpcChannels.sessionsDelete, (_event, id) => sessions.delete(id));
  handle(IpcChannels.sessionsPlace, (_event, id, bounds, fit) =>
    sessions.place(id, parseBounds(bounds), fit === true),
  );
  handle(IpcChannels.sessionsReorder, (_event, ids) => sessions.reorder(ids));
  handle(IpcChannels.sessionsGroups, () => sessionStore.groups());
  handle(IpcChannels.sessionsSaveGroup, (_event, name, ids) => {
    sessionStore.saveGroup(name, ids);
    return sessionStore.groups();
  });
  handle(IpcChannels.sessionsDeleteGroup, (_event, id) => {
    sessionStore.deleteGroup(id);
    return sessionStore.groups();
  });

  const ownerOf = (event: IpcMainInvokeEvent): BrowserWindow => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) throw new Error('Janela não encontrada');
    return win;
  };
  handle(IpcChannels.backupSave, (event) => exportBackup(ownerOf(event), library, sessionStore));
  handle(IpcChannels.backupRestore, async (event) => {
    const result = await importBackup(ownerOf(event), library, sessionStore);
    // Mesmo com erro no meio, mostra o que entrou.
    if (result.status !== 'cancelled') {
      event.sender.send(IpcChannels.libraryChanged, library.list());
      sessions.refresh();
    }
    return result;
  });

  const environment = () => ({
    version: app.getVersion(),
    platform: process.platform,
    system: release(),
  });
  // Endereço fixo: a interface só escolhe o tipo.
  handle(IpcChannels.feedbackOpen, async (_event, kind) => {
    if (isFeedbackKind(kind)) await shell.openExternal(issueUrl(kind, environment()));
  });
  handle(IpcChannels.feedbackCopy, () => clipboard.writeText(environmentText(environment())));
  handle(IpcChannels.sessionsSetActive, (_event, id) => sessions.setActive(id));

  handle(IpcChannels.settingsGet, () => ({
    settings: settings.get(),
    warning: settings.warning,
    activeMemoryMode,
  }));
  handle(IpcChannels.settingsSetTheme, (_event, theme) => {
    const saved = settings.setTheme(theme);
    themeChanged(saved.theme);
    return saved;
  });
  handle(IpcChannels.settingsSetHibernate, (_event, minutes) => settings.setHibernate(minutes));
  handle(IpcChannels.settingsSetMemoryMode, (_event, mode) => settings.setMemoryMode(mode));
  handle(IpcChannels.restart, () => void setImmediate(restartApp));
  handle(IpcChannels.settingsSetRestore, (_event, mode) => settings.setRestore(mode));
  handle(IpcChannels.settingsSetCloseAction, (_event, action) => settings.setCloseAction(action));
  // Adiado para a resposta chegar à interface antes de a janela fechar.
  handle(IpcChannels.quit, () => void setImmediate(() => app.quit()));
  handle(IpcChannels.sessionsMemory, () => sessions.memory());
  handle(IpcChannels.sessionsActivity, () => activity.snapshot(Date.now()));
  handle(IpcChannels.sessionsThumbnail, (_event, id) => sessions.thumbnail(id));
  handle(IpcChannels.sessionsSetMuted, (_event, id, muted) => sessions.setMuted(id, muted));
  handle(IpcChannels.sessionsSetVolume, (_event, id, volume) => sessions.setVolume(id, volume));
  // Único canal atendido para páginas de jogo (pelo preload delas): devolve só um número.
  ipcMain.on(AUDIO_GET, (event) => {
    event.returnValue = sessions.volumeFor(event.sender);
  });
  handle(IpcChannels.sessionsZoom, (_event, id, step) => sessions.zoom(id, step));
  handle(IpcChannels.sessionsClearData, (_event, id, what) => sessions.clearData(id, what));
  handle(IpcChannels.settingsSetAutoRecover, (_event, value) => settings.setAutoRecover(value));
  handle(IpcChannels.updatesGet, () => updates.get());
  handle(IpcChannels.updatesCheck, () => updates.check());
  handle(IpcChannels.updatesInstall, () => updates.install());
  handle(IpcChannels.updatesOpenDownloads, () => updates.openDownloads());
  // Caminho fixo: a interface não escolhe o que será aberto.
  handle(IpcChannels.openLogs, async () => {
    mkdirSync(logDir, { recursive: true });
    await shell.openPath(logDir);
  });
}
