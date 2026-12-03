import { app } from 'electron';
import type { MemoryMode } from '../shared/settings';

/** Opções do Chromium que só valem se aplicadas antes de o app ficar pronto. */
export function applyMemoryMode(mode: MemoryMode): void {
  if (mode === 'performance') return;
  // O motor JavaScript guarda menos memória de reserva e limpa com mais frequência.
  app.commandLine.appendSwitch('js-flags', '--optimize-for-size');
  // Desenho pelo processador: dispensa quase toda a memória da placa de vídeo, com menos quadros.
  if (mode === 'saver') app.disableHardwareAcceleration();
}

export function restartApp(): void {
  // No AppImage o executável em uso é temporário: reabrimos pelo arquivo original.
  const appImage = process.env['APPIMAGE'];
  app.relaunch(appImage ? { execPath: appImage, args: process.argv.slice(1) } : undefined);
  app.quit();
}
