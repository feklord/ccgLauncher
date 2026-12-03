import { Menu, nativeImage, Tray, type NativeImage } from 'electron';

/** A barra de menus do macOS pede um desenho bem menor que a bandeja dos outros sistemas. */
export function trayImage(image: NativeImage): NativeImage {
  const size = process.platform === 'darwin' ? 18 : 32;
  return image.resize({ width: size, height: size, quality: 'best' });
}

export function createTray(iconPath: string, onOpen: () => void, onQuit: () => void): Tray {
  const image = nativeImage.createFromPath(iconPath);
  if (image.isEmpty()) throw new Error(`Ícone não encontrado: ${iconPath}`);
  const tray = new Tray(trayImage(image));
  tray.setToolTip('ccgLauncher');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Abrir ccgLauncher', click: onOpen },
      { type: 'separator' },
      { label: 'Sair', click: onQuit },
    ]),
  );
  tray.on('click', onOpen);
  tray.on('double-click', onOpen);
  return tray;
}
