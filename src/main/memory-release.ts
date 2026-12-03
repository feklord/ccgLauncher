import type { WebContents } from 'electron';

/**
 * Pede ao Chromium que solte o que guarda de reserva, principalmente na placa de vídeo. Usado só
 * sem sessões abertas: com jogos rodando, causaria engasgos neles.
 */
export async function releaseIdleMemory(ui: WebContents): Promise<void> {
  if (ui.isDestroyed() || ui.debugger.isAttached()) return;
  ui.debugger.attach('1.3');
  try {
    await ui.debugger.sendCommand('Memory.simulatePressureNotification', { level: 'critical' });
  } finally {
    ui.debugger.detach();
  }
}
