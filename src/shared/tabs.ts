/** Abas das sessões: atalhos e ordem. Código puro (sem Node nem DOM). */

export type TabShortcut =
  | { type: 'select'; index: number }
  | { type: 'last' }
  | { type: 'step'; delta: 1 | -1 }
  | { type: 'close' };

export interface KeyInput {
  type: string;
  key: string;
  control: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
}

/** Os mesmos atalhos de aba de um navegador; qualquer outra tecla segue para o jogo. */
export function tabShortcut(input: KeyInput, mac = false): TabShortcut | null {
  // No macOS a tecla Command faz o papel do Ctrl.
  const modifier = mac ? input.control !== input.meta : input.control && !input.meta;
  // Alt fica de fora: no teclado brasileiro, AltGr chega como Ctrl+Alt.
  if (input.type !== 'keyDown' || !modifier || input.alt) return null;
  if (input.key === 'Tab') return { type: 'step', delta: input.shift ? -1 : 1 };
  if (input.shift) return null;
  if (/^[1-8]$/.test(input.key)) return { type: 'select', index: Number(input.key) - 1 };
  if (input.key === '9') return { type: 'last' };
  return input.key.toLowerCase() === 'w' ? { type: 'close' } : null;
}

/** Leva a aba arrastada para o lugar daquela sobre a qual foi solta. */
export function moveTab(ids: readonly string[], moved: string, onto: string): string[] {
  const from = ids.indexOf(moved);
  const to = ids.indexOf(onto);
  const next = [...ids];
  if (from < 0 || to < 0 || from === to) return next;
  next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Aba aberta mais próxima, para onde ir ao fechar uma: a seguinte, ou então a anterior. */
export function neighborTab<T extends { id: string; status: string }>(
  tabs: readonly T[],
  id: string,
): T | null {
  const at = tabs.findIndex((tab) => tab.id === id);
  if (at < 0) return null;
  const open = (tab: T) => tab.status !== 'closed';
  return tabs.slice(at + 1).find(open) ?? tabs.slice(0, at).reverse().find(open) ?? null;
}
