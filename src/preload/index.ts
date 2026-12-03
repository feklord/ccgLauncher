import { contextBridge, ipcRenderer } from 'electron';
import { IpcChannels, type CcgApi } from '../shared/ipc';

// Ponte mínima: cada função chama um canal fixo. Nunca expor ipcRenderer
// diretamente nem funções genéricas (invoke(canal, ...)).
const api: CcgApi = {
  getAppInfo: () => ipcRenderer.invoke(IpcChannels.getAppInfo),
  library: {
    list: () => ipcRenderer.invoke(IpcChannels.libraryList),
    add: (input) => ipcRenderer.invoke(IpcChannels.libraryAdd, input),
    update: (id, input) => ipcRenderer.invoke(IpcChannels.libraryUpdate, id, input),
    remove: (id) => ipcRenderer.invoke(IpcChannels.libraryRemove, id),
    pickIcon: () => ipcRenderer.invoke(IpcChannels.libraryPickIcon),
  },
  settings: {
    get: () => ipcRenderer.invoke(IpcChannels.settingsGet),
    setRestore: (mode) => ipcRenderer.invoke(IpcChannels.settingsSetRestore, mode),
  },
  sessions: {
    list: () => ipcRenderer.invoke(IpcChannels.sessionsList),
    create: (gameId, name) => ipcRenderer.invoke(IpcChannels.sessionsCreate, gameId, name),
    open: (id) => ipcRenderer.invoke(IpcChannels.sessionsOpen, id),
    close: (id) => ipcRenderer.invoke(IpcChannels.sessionsClose, id),
    reload: (id) => ipcRenderer.invoke(IpcChannels.sessionsReload, id),
    rename: (id, name) => ipcRenderer.invoke(IpcChannels.sessionsRename, id, name),
    delete: (id) => ipcRenderer.invoke(IpcChannels.sessionsDelete, id),
    setVisible: (id, bounds) => ipcRenderer.invoke(IpcChannels.sessionsSetVisible, id, bounds),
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
