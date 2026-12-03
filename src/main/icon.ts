import { BrowserWindow, dialog, nativeImage, type IpcMainInvokeEvent } from 'electron';
import { statSync } from 'node:fs';
import type { PickIconResponse } from '../shared/ipc';
import { isValidIcon } from '../shared/library';

const SOURCE_MAX_BYTES = 5 * 1024 * 1024;
const ICON_SIZE = 128;

/** Usuário escolhe uma imagem; devolvemos um PNG pequeno embutido (data URL). */
export async function pickIcon(event: IpcMainInvokeEvent): Promise<PickIconResponse> {
  const parent = BrowserWindow.fromWebContents(event.sender);
  const options: Electron.OpenDialogOptions = {
    title: 'Escolher ícone',
    properties: ['openFile'],
    filters: [{ name: 'Imagens', extensions: ['png', 'jpg', 'jpeg'] }],
  };
  const result = parent
    ? await dialog.showOpenDialog(parent, options)
    : await dialog.showOpenDialog(options);
  const path = result.filePaths[0];
  if (result.canceled || !path) return { status: 'cancelled' };

  try {
    if (statSync(path).size > SOURCE_MAX_BYTES) {
      return { status: 'error', message: 'Imagem grande demais (máximo 5 MB).' };
    }
    const image = nativeImage.createFromPath(path);
    if (image.isEmpty()) {
      return { status: 'error', message: 'Não foi possível ler a imagem. Use PNG ou JPG.' };
    }
    const { width, height } = image.getSize();
    const resized = image.resize(width >= height ? { width: ICON_SIZE } : { height: ICON_SIZE });
    const icon = resized.toDataURL();
    if (!isValidIcon(icon)) return { status: 'error', message: 'Não foi possível usar a imagem.' };
    return { status: 'picked', icon };
  } catch {
    return { status: 'error', message: 'Não foi possível abrir o arquivo.' };
  }
}
