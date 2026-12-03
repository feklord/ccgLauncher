import { Menu, nativeImage, Tray } from 'electron';

export function createTray(iconPath: string, onOpen: () => void, onQuit: () => void): Tray {
  const image = nativeImage.createFromPath(iconPath);
  if (image.isEmpty()) throw new Error(`Ícone não encontrado: ${iconPath}`);
  const tray = new Tray(image.resize({ width: 32, height: 32, quality: 'best' }));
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
