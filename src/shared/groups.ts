/** Grupos de sessões: conjuntos nomeados, abertos com um clique. Código puro. */

export const GROUP_NAME_MAX = 40;
export const GROUPS_MAX = 50;

export interface SessionGroup {
  id: string;
  name: string;
  /** Ids das sessões, na ordem escolhida. */
  sessions: string[];
}

export function cleanGroupName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().slice(0, GROUP_NAME_MAX).trim();
  return name || null;
}

export const sameName = (a: string, b: string): boolean =>
  a.localeCompare(b, 'pt', { sensitivity: 'accent' }) === 0;
