import { app, shell, type BrowserWindow, type Tray } from 'electron';
import { join } from 'node:path';
import { appIdFor, type ThemeName } from '../shared/theme';
import { updateLinuxEntry, updateWindowsShortcuts } from './shortcut-icons';
import { themeIconPath, themeImage } from './theme-icons';
import { paintWindow } from './window-theme';

/** O ícone da cor, no Windows. O roxo é o que já vem no executável. */
const windowsIcon = (theme: ThemeName) =>
  theme === 'roxo' ? process.execPath : themeIconPath(theme, 'ico');

/** O botão na barra de tarefas segue a identidade da janela, não só o ícone dela. */
function updateTaskbar(theme: ThemeName, win: BrowserWindow): void {
  if (process.platform !== 'win32') return;
  app.setAppUserModelId(appIdFor(theme));
  win.setAppDetails({
    appId: appIdFor(theme),
    appIconPath: app.isPackaged ? windowsIcon(theme) : themeIconPath(theme, 'ico'),
    appIconIndex: 0,
  });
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

/** Leva a cor escolhida para fora da interface: janela, bandeja e atalhos. */
export function applyAppTheme(
  theme: ThemeName,
  win: BrowserWindow | null,
  tray: Tray | null,
  log: (message: string) => void,
): void {
  const steps: [string, () => void][] = [
    [
      'janela',
      () => win && !win.isDestroyed() && (paintWindow(win, theme), win.setIcon(themeImage(theme))),
    ],
    [
      'bandeja',
      () => tray?.setImage(themeImage(theme).resize({ width: 32, height: 32, quality: 'best' })),
    ],
    // Atalhos antes: a barra de tarefas consulta o atalho de mesma identidade.
    ['atalhos', () => updateShortcuts(theme)],
    ['barra de tarefas', () => win && !win.isDestroyed() && updateTaskbar(theme, win)],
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
