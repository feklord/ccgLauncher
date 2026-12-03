import { app, shell, type BrowserWindow, type Tray } from 'electron';
import { join } from 'node:path';
import type { ThemeName } from '../shared/theme';
import { updateLinuxEntry, updateWindowsShortcuts } from './shortcut-icons';
import { themeIconPath, themeImage } from './theme-icons';
import { paintWindow } from './window-theme';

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
      // O roxo é o ícone que já vem no executável.
      original ? process.execPath : themeIconPath(theme, 'ico'),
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
    ['atalhos', () => updateShortcuts(theme)],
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
