import { contextBridge, ipcRenderer } from 'electron';
import { IpcChannels, type CcgApi } from '../shared/ipc';

// Ponte mínima: cada função chama um canal fixo. Nunca expor ipcRenderer
// diretamente nem funções genéricas (invoke(canal, ...)).
const api: CcgApi = {
  getAppInfo: () => ipcRenderer.invoke(IpcChannels.getAppInfo),
  quit: () => ipcRenderer.invoke(IpcChannels.quit),
  restart: () => ipcRenderer.invoke(IpcChannels.restart),
  openLogs: () => ipcRenderer.invoke(IpcChannels.openLogs),
  library: {
    list: () => ipcRenderer.invoke(IpcChannels.libraryList),
    add: (input) => ipcRenderer.invoke(IpcChannels.libraryAdd, input),
    update: (id, input) => ipcRenderer.invoke(IpcChannels.libraryUpdate, id, input),
    remove: (id) => ipcRenderer.invoke(IpcChannels.libraryRemove, id),
    pickIcon: () => ipcRenderer.invoke(IpcChannels.libraryPickIcon),
    onChanged: (listener) => {
      const handler = (_event: unknown, games: Parameters<typeof listener>[0]) => listener(games);
      ipcRenderer.on(IpcChannels.libraryChanged, handler);
      return () => void ipcRenderer.removeListener(IpcChannels.libraryChanged, handler);
    },
  },
  backup: {
    save: () => ipcRenderer.invoke(IpcChannels.backupSave),
    restore: () => ipcRenderer.invoke(IpcChannels.backupRestore),
  },
  feedback: {
    open: (kind) => ipcRenderer.invoke(IpcChannels.feedbackOpen, kind),
    copy: () => ipcRenderer.invoke(IpcChannels.feedbackCopy),
  },
  settings: {
    get: () => ipcRenderer.invoke(IpcChannels.settingsGet),
    setHibernate: (minutes) => ipcRenderer.invoke(IpcChannels.settingsSetHibernate, minutes),
    setTheme: (theme) => ipcRenderer.invoke(IpcChannels.settingsSetTheme, theme),
    setMemoryMode: (mode) => ipcRenderer.invoke(IpcChannels.settingsSetMemoryMode, mode),
    setRestore: (mode) => ipcRenderer.invoke(IpcChannels.settingsSetRestore, mode),
    setAutoRecover: (value) => ipcRenderer.invoke(IpcChannels.settingsSetAutoRecover, value),
    setCloseAction: (action) => ipcRenderer.invoke(IpcChannels.settingsSetCloseAction, action),
  },
  updates: {
    get: () => ipcRenderer.invoke(IpcChannels.updatesGet),
    check: () => ipcRenderer.invoke(IpcChannels.updatesCheck),
    install: () => ipcRenderer.invoke(IpcChannels.updatesInstall),
    openDownloads: () => ipcRenderer.invoke(IpcChannels.updatesOpenDownloads),
    onChanged: (listener) => {
      const handler = (_event: unknown, state: Parameters<typeof listener>[0]) => listener(state);
      ipcRenderer.on(IpcChannels.updatesChanged, handler);
      return () => void ipcRenderer.removeListener(IpcChannels.updatesChanged, handler);
    },
  },
  sessions: {
    list: () => ipcRenderer.invoke(IpcChannels.sessionsList),
    create: (gameId, name) => ipcRenderer.invoke(IpcChannels.sessionsCreate, gameId, name),
    open: (id) => ipcRenderer.invoke(IpcChannels.sessionsOpen, id),
    close: (id) => ipcRenderer.invoke(IpcChannels.sessionsClose, id),
    reload: (id) => ipcRenderer.invoke(IpcChannels.sessionsReload, id),
    rename: (id, name) => ipcRenderer.invoke(IpcChannels.sessionsRename, id, name),
    delete: (id) => ipcRenderer.invoke(IpcChannels.sessionsDelete, id),
    place: (id, bounds, fit) => ipcRenderer.invoke(IpcChannels.sessionsPlace, id, bounds, fit),
    memory: () => ipcRenderer.invoke(IpcChannels.sessionsMemory),
    activity: () => ipcRenderer.invoke(IpcChannels.sessionsActivity),
    thumbnail: (id) => ipcRenderer.invoke(IpcChannels.sessionsThumbnail, id),
    onRecovered: (listener) => {
      const handler = (_event: unknown, data: Parameters<typeof listener>[0]) => listener(data);
      ipcRenderer.on(IpcChannels.sessionsRecovered, handler);
      return () => void ipcRenderer.removeListener(IpcChannels.sessionsRecovered, handler);
    },
    setMuted: (id, muted) => ipcRenderer.invoke(IpcChannels.sessionsSetMuted, id, muted),
    setVolume: (id, volume) => ipcRenderer.invoke(IpcChannels.sessionsSetVolume, id, volume),
    zoom: (id, step) => ipcRenderer.invoke(IpcChannels.sessionsZoom, id, step),
    clearData: (id, what) => ipcRenderer.invoke(IpcChannels.sessionsClearData, id, what),
    reorder: (ids) => ipcRenderer.invoke(IpcChannels.sessionsReorder, ids),
    groups: () => ipcRenderer.invoke(IpcChannels.sessionsGroups),
    saveGroup: (name, ids) => ipcRenderer.invoke(IpcChannels.sessionsSaveGroup, name, ids),
    deleteGroup: (id) => ipcRenderer.invoke(IpcChannels.sessionsDeleteGroup, id),
    onShortcut: (listener) => {
      const handler = (_event: unknown, shortcut: Parameters<typeof listener>[0]) =>
        listener(shortcut);
      ipcRenderer.on(IpcChannels.sessionsShortcut, handler);
      return () => void ipcRenderer.removeListener(IpcChannels.sessionsShortcut, handler);
    },
    setActive: (id) => ipcRenderer.invoke(IpcChannels.sessionsSetActive, id),
    onReveal: (listener) => {
      const handler = (_event: unknown, sessionId: string) => listener(sessionId);
      ipcRenderer.on(IpcChannels.sessionsReveal, handler);
      return () => void ipcRenderer.removeListener(IpcChannels.sessionsReveal, handler);
    },
    onChanged: (listener) => {
      // O objeto de evento do Electron nunca chega ao renderer.
      const handler = (_event: unknown, sessions: Parameters<typeof listener>[0]) =>
        listener(sessions);
      ipcRenderer.on(IpcChannels.sessionsChanged, handler);
      return () => void ipcRenderer.removeListener(IpcChannels.sessionsChanged, handler);
    },
  },
};

contextBridge.exposeInMainWorld('ccg', api);
