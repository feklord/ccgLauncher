import { app, clipboard, dialog, net, shell } from 'electron';
import { autoUpdater, type UpdateInfo } from 'electron-updater';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { isNewer, RELEASES_URL, updateMode, type UpdateState } from '../shared/update';
import {
  assetUrl,
  bundlePath,
  download,
  macAsset,
  removeLeftovers,
  replaceBlocker,
  swapBundle,
} from './mac-install';
import { installPacman, manualCommand, type InstallResult } from './pacman-install';

const LATEST_API = 'https://api.github.com/repos/feklord/ccgLauncher/releases/latest';
const FIRST_CHECK_MS = 10_000;
const CHECK_EVERY_MS = 30 * 60 * 1000;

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

function packageType(): string | null {
  if (process.platform !== 'linux') return null;
  try {
    return readFileSync(join(process.resourcesPath, 'package-type'), 'utf8').trim();
  } catch {
    return null;
  }
}

export function createUpdates({ log, onChange, prepareInstall }: Options): Updates {
  const mac = process.platform === 'darwin';
  const mode = updateMode(
    process.platform,
    app.isPackaged,
    Boolean(process.env['APPIMAGE']),
    packageType(),
  );
  /** Arquivo baixado e conferido, à espera do clique. */
  let downloaded: string | null = null;
  let state: UpdateState = { mode, status: 'idle', version: null, percent: 0 };
  const set = (change: Partial<UpdateState>) => {
    state = { ...state, ...change };
    onChange(state);
  };
  const failed = (error: unknown) => {
    log(`atualizacao falhou: ${String(error)}`);
    // Uma versão já baixada continua pronta mesmo que uma checagem posterior falhe.
    if (state.status !== 'ready' && state.status !== 'installing') set({ status: 'error' });
  };

  const ready = (version: string, file: string) => {
    log(`versao ${version} pronta para instalar`);
    downloaded = file;
    set({ status: 'ready', version, percent: 100 });
  };

  /** No macOS o download é nosso: o da biblioteca depende do atualizador que exige assinatura. */
  async function downloadForMac(info: UpdateInfo): Promise<void> {
    const asset = macAsset(info.files, process.arch);
    if (!asset) throw new Error(`a versao ${info.version} nao tem arquivo para ${process.arch}`);
    const target = join(app.getPath('userData'), 'updates', asset.url);
    await download(
      assetUrl(info.version, asset.url),
      target,
      asset,
      (url) => net.fetch(url),
      (percent) => {
        if (percent !== state.percent) set({ percent });
      },
    );
    ready(info.version, target);
  }

  if (mode === 'auto' || mode === 'click') {
    autoUpdater.logger = null;
    autoUpdater.autoDownload = !mac;
    // Quem não clicar em "Reiniciar e atualizar" recebe a versão nova ao sair do app. No modo
    // click isso abriria um pedido de senha de surpresa: só instala quando a pessoa pede.
    autoUpdater.autoInstallOnAppQuit = mode === 'auto';
    autoUpdater.on('update-available', (info) => {
      log(`versao ${info.version} encontrada, baixando`);
      set({ status: 'downloading', version: info.version, percent: 0 });
      if (mac) void downloadForMac(info).catch(failed);
    });
    autoUpdater.on('update-not-available', () => set({ status: 'current', version: null }));
    autoUpdater.on('download-progress', (progress) =>
      set({ status: 'downloading', percent: Math.round(progress.percent) }),
    );
    autoUpdater.on('update-downloaded', (info) => ready(info.version, info.downloadedFile));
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
    const busy = ['checking', 'downloading', 'ready', 'installing'].includes(state.status);
    if (mode === 'off' || busy) return;
    set({ status: 'checking' });
    try {
      if (mode === 'manual') await lookUp();
      else await autoUpdater.checkForUpdates();
    } catch (error) {
      failed(error);
    }
  }

  async function offer(detail: string, action: string, run: () => void): Promise<void> {
    const { response } = await dialog.showMessageBox({
      type: 'warning',
      title: 'ccgLauncher',
      message: 'Não foi possível instalar a atualização',
      detail,
      buttons: [action, 'Fechar'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (response === 0) run();
  }

  async function installPackage(file: string): Promise<InstallResult> {
    const { result, output } = await installPacman(file);
    if (result === 'failed') {
      log(`pacman nao instalou: ${output}`);
      const command = manualCommand(file);
      void offer(`Rode no terminal:\n\n${command}`, 'Copiar comando', () =>
        clipboard.writeText(command),
      );
    }
    return result;
  }

  async function installBundle(zip: string): Promise<InstallResult> {
    const bundle = bundlePath(app.getPath('exe'));
    const blocker = bundle ? await replaceBlocker(bundle) : 'temporary';
    const page = () => void shell.openExternal(RELEASES_URL);
    if (!bundle || blocker) {
      void offer(
        blocker === 'readonly'
          ? 'Sem permissão para trocar o app nesta pasta. Baixe a versão nova pela página oficial.'
          : 'Arraste o ccgLauncher para a pasta Aplicativos, abra por lá e tente de novo.',
        'Abrir página de download',
        page,
      );
      return 'failed';
    }
    try {
      await swapBundle(zip, bundle, async (file, folder) => {
        await promisify(execFile)('/usr/bin/ditto', ['-x', '-k', file, folder]);
      });
      return 'installed';
    } catch (error) {
      log(`nao foi possivel trocar o app: ${String(error)}`);
      void offer('Baixe a versão nova pela página oficial.', 'Abrir página de download', page);
      return 'failed';
    }
  }

  return {
    get: () => state,
    check,
    start() {
      if (mode === 'off') return;
      const bundle = mac ? bundlePath(app.getPath('exe')) : null;
      if (bundle) {
        void removeLeftovers(bundle).catch((error: unknown) =>
          log(`sobras de atualizacao nao removidas: ${String(error)}`),
        );
      }
      setTimeout(() => void check(), FIRST_CHECK_MS).unref();
      setInterval(() => void check(), CHECK_EVERY_MS).unref();
    },
    async install() {
      if (state.status !== 'ready') return;
      if (mode === 'auto') {
        await prepareInstall();
        // Instalação silenciosa, reabrindo o app em seguida.
        autoUpdater.quitAndInstall(true, true);
        return;
      }
      if (!downloaded) return;
      set({ status: 'installing' });
      let result: InstallResult = 'failed';
      try {
        result = await (mac ? installBundle(downloaded) : installPackage(downloaded));
      } catch (error) {
        log(`atualizacao nao instalada: ${String(error)}`);
      }
      if (result !== 'installed') {
        set({ status: 'ready' });
        return;
      }
      await prepareInstall();
      app.relaunch();
      app.quit();
    },
    // Endereço fixo: a interface não escolhe o que será aberto.
    openDownloads: () => shell.openExternal(RELEASES_URL),
  };
}
