import { app, nativeImage } from 'electron';
import { join } from 'node:path';
import type { ThemeName } from '../shared/theme';

/** Fora do asar no app instalado: o Explorer e a bandeja precisam de arquivos de verdade. */
export const themeIconPath = (theme: ThemeName, extension: 'png' | 'ico' | 'dock.png'): string =>
  join(
    app.getAppPath().replace(/app\.asar$/, 'app.asar.unpacked'),
    'resources',
    'icons',
    `${theme}.${extension}`,
  );

export const themeImage = (theme: ThemeName) =>
  nativeImage.createFromPath(themeIconPath(theme, process.platform === 'win32' ? 'ico' : 'png'));
