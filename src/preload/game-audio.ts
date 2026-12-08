/**
 * Preload das páginas de jogo, registrado só nas sessões em que o volume foi baixado. Não expõe
 * nada à página: apenas aplica o volume escolhido.
 */
import { contextBridge, ipcRenderer } from 'electron';
import { AUDIO_GET, AUDIO_SET, installVolume, VOLUME_MAX } from '../shared/audio';

const apply = (level: number) =>
  contextBridge.executeInMainWorld({ func: installVolume, args: [level] });

// Síncrono de propósito: precisa valer antes do primeiro script do jogo.
const level: unknown = ipcRenderer.sendSync(AUDIO_GET);
// Em 100% a página fica intocada.
if (typeof level === 'number' && level < VOLUME_MAX) {
  apply(level);
  ipcRenderer.on(AUDIO_SET, (_event, next: number) => apply(next));
}
