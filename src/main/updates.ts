import { app, net, shell } from 'electron';
import { autoUpdater } from 'electron-updater';
import { isNewer, RELEASES_URL, updateMode, type UpdateState } from '../shared/update';

const LATEST_API = 'https://api.github.com/repos/feklord/ccgLauncher/releases/latest';
const FIRST_CHECK_MS = 10_000;
const CHECK_EVERY_MS = 4 * 60 * 60 * 1000;

interface Options {
  log: (message: string) => void;
  onChange: (state: UpdateState) => void;
  /** Grava os dados das sessões antes de o instalador assumir. */
  prepareInstall: () => Promise<void>;
}

export interface Updates {
  get(): UpdateState;
  start(): void;
  check(): Promise<void>;
  install(): Promise<void>;
  openDownloads(): Promise<void>;
}

export function createUpdates({ log, onChange, prepareInstall }: Options): Updates {
  const mode = updateMode(process.platform, app.isPackaged, Boolean(process.env['APPIMAGE']));
  let state: UpdateState = { mode, status: 'idle', version: null, percent: 0 };
  const set = (change: Partial<UpdateState>) => {
    state = { ...state, ...change };
    onChange(state);
  };
  const failed = (error: unknown) => {
    log(`atualizacao falhou: ${String(error)}`);
    // Uma versão já baixada continua pronta mesmo que uma checagem posterior falhe.
    if (state.status !== 'ready') set({ status: 'error' });
  };

  if (mode === 'auto') {
    autoUpdater.logger = null;
    autoUpdater.autoDownload = true;
    // Quem não clicar em "Reiniciar e atualizar" recebe a versão nova ao sair do app.
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('update-available', (info) => {
      log(`versao ${info.version} encontrada, baixando`);
      set({ status: 'downloading', version: info.version, percent: 0 });
    });
    autoUpdater.on('update-not-available', () => set({ status: 'current', version: null }));
    autoUpdater.on('download-progress', (progress) =>
      set({ status: 'downloading', percent: Math.round(progress.percent) }),
    );
    autoUpdater.on('update-downloaded', (info) => {
      log(`versao ${info.version} pronta para instalar`);
      set({ status: 'ready', version: info.version, percent: 100 });
    });
    autoUpdater.on('error', failed);
  }

  /** Pacotes do sistema não podem se trocar sozinhos: só perguntamos qual é a versão mais nova. */
  async function lookUp(): Promise<void> {
    const response = await net.fetch(LATEST_API, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!response.ok) throw new Error(`resposta ${response.status}`);
    const { tag_name: tag } = (await response.json()) as { tag_name?: unknown };
    if (typeof tag === 'string' && isNewer(tag, app.getVersion())) {
      set({ status: 'available', version: tag.replace(/^v/, '') });
    } else {
      set({ status: 'current', version: null });
    }
  }

  async function check(): Promise<void> {
    if (mode === 'off' || ['checking', 'downloading', 'ready'].includes(state.status)) return;
    set({ status: 'checking' });
    try {
      if (mode === 'auto') await autoUpdater.checkForUpdates();
      else await lookUp();
    } catch (error) {
      failed(error);
    }
  }

  return {
    get: () => state,
    check,
    start() {
      if (mode === 'off') return;
      setTimeout(() => void check(), FIRST_CHECK_MS).unref();
      setInterval(() => void check(), CHECK_EVERY_MS).unref();
    },
    async install() {
      if (state.status !== 'ready') return;
      await prepareInstall();
      // Instalação silenciosa, reabrindo o app em seguida.
      autoUpdater.quitAndInstall(true, true);
    },
    // Endereço fixo: a interface não escolhe o que será aberto.
    openDownloads: () => shell.openExternal(RELEASES_URL),
  };
}
