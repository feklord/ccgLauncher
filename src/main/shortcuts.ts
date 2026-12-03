import type { WebContents } from 'electron';
import { tabShortcut, type TabShortcut } from '../shared/tabs';

/**
 * Captura os atalhos de aba antes da página. Só teclas reais chegam aqui: um jogo não consegue
 * disparar esses atalhos por script.
 */
export function watchShortcuts(contents: WebContents, send: (shortcut: TabShortcut) => void): void {
  contents.on('before-input-event', (event, input) => {
    const shortcut = tabShortcut(input, process.platform === 'darwin');
    if (!shortcut) return;
    event.preventDefault();
    // Tecla segurada não deve fechar várias sessões em sequência.
    if (input.isAutoRepeat && shortcut.type === 'close') return;
    send(shortcut);
  });
}
