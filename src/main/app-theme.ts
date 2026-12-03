import { app, shell, type BrowserWindow, type Tray } from 'electron';
import { join } from 'node:path';
import { appIdFor, type ThemeName } from '../shared/theme';
import { updateLinuxEntry, updateWindowsShortcuts } from './shortcut-icons';
import { themeIconPath, themeImage } from './theme-icons';
import { trayImage } from './tray';
import { paintWindow } from './window-theme';

/** O ícone da cor, no Windows. O roxo é o que já vem no executável. */
const windowsIcon = (theme: ThemeName) =>
  theme === 'roxo' ? process.execPath : themeIconPath(theme, 'ico');

/** O botão na barra de tarefas segue a identidade da janela, não só o ícone dela. */
function updateTaskbar(theme: ThemeName, win: BrowserWindow, live: boolean): void {
  if (process.platform !== 'win32') return;
  clearTimeout(pendingButton);
  app.setAppUserModelId(appIdFor(theme));
  win.setAppDetails({
    appId: appIdFor(theme),
    appIconPath: app.isPackaged ? windowsIcon(theme) : themeIconPath(theme, 'ico'),
    appIconIndex: 0,
  });
  if (live) recreateButton(win, theme);
}

/** Tempo para o Windows perceber que os atalhos mudaram. */
const BUTTON_DELAY_MS = 1500;
let pendingButton: NodeJS.Timeout | undefined;

/**
 * Com o app aberto, o Windows pode manter o desenho antigo no botão. Tirar e recolocar o botão faz
 * o que reabrir o app faria.
 */
function recreateButton(win: BrowserWindow, theme: ThemeName): void {
  win.setSkipTaskbar(true);
  pendingButton = setTimeout(() => {
    if (win.isDestroyed()) return;
    win.setIcon(themeImage(theme));
    // Na bandeja não há botão a recolocar agora: volta quando a janela aparecer.
    // Minimizada conta como não visível, mas só se alcança pelo botão: ele volta já.
    if (win.isVisible() || win.isMinimized()) win.setSkipTaskbar(false);
    else win.once('show', () => win.setSkipTaskbar(false));
  }, BUTTON_DELAY_MS);
}

function updateShortcuts(theme: ThemeName): void {
  // Em desenvolvimento não há atalhos nossos: o executável é o próprio Electron.
  if (!app.isPackaged) return;
  const original = theme === 'roxo';
  if (process.platform === 'win32') {
    const roaming = app.getPath('appData');
    updateWindowsShortcuts(
      shell,
      [
        app.getPath('desktop'),
        join(roaming, 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
        join(roaming, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar'),
      ],
      process.execPath,
      windowsIcon(theme),
      appIdFor(theme),
    );
  } else if (process.platform === 'linux' && !process.env['APPIMAGE']) {
    const name = 'ccglauncher.desktop';
    updateLinuxEntry(
      join('/usr/share/applications', name),
      join(app.getPath('home'), '.local', 'share', 'applications'),
      name,
      original ? null : themeIconPath(theme, 'png'),
    );
  }
}

/** No macOS o ícone é do app, no Dock; nos outros sistemas é da janela. */
function updateIcon(theme: ThemeName, win: BrowserWindow | null): void {
  if (process.platform === 'darwin') app.dock?.setIcon(themeIconPath(theme, 'dock.png'));
  else if (win && !win.isDestroyed()) win.setIcon(themeImage(theme));
}

/** Leva a cor escolhida para fora da interface: janela, bandeja e atalhos. */
export function applyAppTheme(
  theme: ThemeName,
  win: BrowserWindow | null,
  tray: Tray | null,
  log: (message: string) => void,
  /** true quando o usuário trocou a cor agora, com a janela já na tela. */
  live = false,
): void {
  const steps: [string, () => void][] = [
    ['janela', () => win && !win.isDestroyed() && paintWindow(win, theme)],
    ['ícone', () => updateIcon(theme, win)],
    ['bandeja', () => tray?.setImage(trayImage(themeImage(theme)))],
    // Atalhos antes: a barra de tarefas consulta o atalho de mesma identidade.
    ['atalhos', () => updateShortcuts(theme)],
    ['barra de tarefas', () => win && !win.isDestroyed() && updateTaskbar(theme, win, live)],
  ];
  // Cada parte é um enfeite: se uma falhar, as outras seguem.
  for (const [part, run] of steps) {
    try {
      run();
    } catch (error) {
      log(`nao foi possivel aplicar a cor (${part}): ${String(error)}`);
    }
  }
}
