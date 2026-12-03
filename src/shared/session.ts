/** Modelo das sessões de jogo. Código puro (sem Node nem DOM). */

export const SESSION_NAME_MAX = 60;

/** Dados salvos em disco. */
export interface Session {
  /** UUID fixo: dá nome à partition. Nunca derivar do nome da sessão. */
  id: string;
  gameId: string;
  name: string;
  createdAt: string;
}

export type SessionStatus = 'closed' | 'loading' | 'ready' | 'error' | 'crashed';

export interface SessionState extends Session {
  status: SessionStatus;
  /** Mensagem quando status é 'error' ou 'crashed'. */
  error: string | null;
}

/** Memória aproximada, em MB. */
export interface MemoryUsage {
  sessions: Record<string, number>;
  totalMb: number;
}

/** Retângulo da área de jogo, em pixels CSS da janela principal. */
export interface ViewBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isSessionId = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value);

export const partitionDirName = (id: string): string => `session-${id}`;
export const partitionName = (id: string): string => `persist:${partitionDirName(id)}`;

/** Nome aparado; null se vazio. Corta no limite. */
export function cleanSessionName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().slice(0, SESSION_NAME_MAX).trim();
  return name || null;
}

export function parseBounds(raw: unknown): ViewBounds | null {
  const data = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const values = ['x', 'y', 'width', 'height'].map((key) => data[key]);
  if (!values.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 20_000)) {
    return null;
  }
  const [x, y, width, height] = values as number[];
  return { x: x!, y: y!, width: width!, height: height! };
}

/** Quantas sessões cabem na grade ao mesmo tempo. */
export const GRID_SIZE = 4;

/** Tamanho em que o jogo é desenhado sem reduzir quando está na grade. */
const FIT_WIDTH = 1200;
const FIT_HEIGHT = 700;
const MIN_ZOOM = 0.45;

/** Reduz a página para o jogo caber num painel pequeno; nunca amplia. */
export function fitZoom(bounds: ViewBounds): number {
  const zoom = Math.min(1, bounds.width / FIT_WIDTH, bounds.height / FIT_HEIGHT);
  return Math.round(Math.max(MIN_ZOOM, zoom) * 100) / 100;
}
