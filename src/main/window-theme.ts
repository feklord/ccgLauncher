import type { BrowserWindow } from 'electron';
import { paletteOf, type ThemeName } from '../shared/theme';

/** Altura dos botões nativos desenhados sobre a barra do topo. */
const OVERLAY_HEIGHT = 45;

export function windowColors(theme: ThemeName) {
  const palette = paletteOf(theme);
  return {
    backgroundColor: palette.bg,
    titleBarOverlay: { color: palette.bgElev, symbolColor: palette.text, height: OVERLAY_HEIGHT },
  };
}

/** Repinta o que a interface não alcança: o fundo da janela e os botões nativos. */
export function paintWindow(win: BrowserWindow, theme: ThemeName): void {
  const colors = windowColors(theme);
  win.setBackgroundColor(colors.backgroundColor);
  // No macOS os botões são do sistema e não existe este método.
  if (process.platform !== 'darwin') win.setTitleBarOverlay(colors.titleBarOverlay);
}
