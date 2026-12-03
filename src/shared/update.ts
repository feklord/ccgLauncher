/** Atualização do aplicativo. Código puro (sem Node nem DOM). */

export const RELEASES_URL = 'https://github.com/feklord/ccgLauncher/releases/latest';

/**
 * auto: baixa e instala sozinho. manual: só avisa (pacote do sistema, como o pacman).
 * off: rodando fora de uma instalação.
 */
export type UpdateMode = 'auto' | 'manual' | 'off';

export interface UpdateState {
  mode: UpdateMode;
  status: 'idle' | 'checking' | 'current' | 'downloading' | 'available' | 'ready' | 'error';
  /** Versão nova, quando há uma. */
  version: string | null;
  /** Andamento do download, de 0 a 100. */
  percent: number;
}

export function updateMode(platform: string, packaged: boolean, appImage: boolean): UpdateMode {
  if (!packaged) return 'off';
  if (platform === 'win32') return 'auto';
  if (platform === 'linux') return appImage ? 'auto' : 'manual';
  return 'off';
}

const VERSION = /^v?(\d+)\.(\d+)\.(\d+)$/;

/** Compara versões x.y.z; qualquer outro formato é ignorado. */
export function isNewer(candidate: string, current: string): boolean {
  const a = VERSION.exec(candidate);
  const b = VERSION.exec(current);
  if (!a || !b) return false;
  for (let i = 1; i <= 3; i++) {
    const difference = Number(a[i]) - Number(b[i]);
    if (difference !== 0) return difference > 0;
  }
  return false;
}
