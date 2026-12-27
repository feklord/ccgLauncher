/** Modelo das sessões de jogo. Código puro (sem Node nem DOM). */

export const SESSION_NAME_MAX = 60;

/** Dados salvos em disco. */
export interface Session {
  /** UUID fixo: dá nome à partition. Nunca derivar do nome da sessão. */
  id: string;
  gameId: string;
  name: string;
  createdAt: string;
  /** Zoom escolhido pelo usuário; 1 = padrão. */
  zoom: number;
  /** Sem som. */
  muted: boolean;
  /** De 0 a 100. */
  volume: number;
}

export type SessionStatus = 'closed' | 'loading' | 'ready' | 'error' | 'crashed';

export interface SessionState extends Session {
  status: SessionStatus;
  /** Mensagem quando status é 'error' ou 'crashed'. */
  error: string | null;
  /** O volume escolhido só passa a valer depois de recarregar. */
  volumePending: boolean;
}

/** Memória aproximada, em MB. */
export interface MemoryUsage {
  sessions: Record<string, number>;
  totalMb: number;
  /** Memória livre no computador inteiro. */
  /** null quando o sistema não informa um número confiável. */
  freeMb: number | null;
  /** Uso de processador, em %, por sessão e do app inteiro. */
  cpu: Record<string, number>;
  totalCpu: number;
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

/** Opções de quantas sessões aparecem na grade ao mesmo tempo. */
export const GRID_SIZES: readonly number[] = [2, 4, 6, 9];

const USER_ZOOM = { min: 0.5, max: 2, step: 0.1 };

export type ZoomStep = -1 | 0 | 1;

export const isZoomStep = (value: unknown): value is ZoomStep =>
  value === -1 || value === 0 || value === 1;

/** Mantém o zoom do usuário dentro dos limites; valor estranho vira o padrão. */
export function cleanZoom(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
  return Math.round(Math.min(USER_ZOOM.max, Math.max(USER_ZOOM.min, value)) * 100) / 100;
}

export const stepZoom = (current: number, step: ZoomStep): number =>
  step === 0 ? 1 : cleanZoom(current + step * USER_ZOOM.step);

export const CLEAR_TARGETS = ['cache', 'all'] as const;

/** O que apagar de uma sessão: só o cache, ou tudo (inclusive o login). */
export type ClearTarget = (typeof CLEAR_TARGETS)[number];

export const isClearTarget = (value: unknown): value is ClearTarget =>
  (CLEAR_TARGETS as readonly unknown[]).includes(value);

/** Tamanho em que o jogo é desenhado sem reduzir quando está na grade. */
const FIT_WIDTH = 1200;
const FIT_HEIGHT = 700;
const MIN_ZOOM = 0.45;

/** Reduz a página para o jogo caber num painel pequeno; nunca amplia. */
export function fitZoom(bounds: ViewBounds): number {
  const zoom = Math.min(1, bounds.width / FIT_WIDTH, bounds.height / FIT_HEIGHT);
  return Math.round(Math.max(MIN_ZOOM, zoom) * 100) / 100;
}

/** Abaixo disso o computador tende a ficar lento. */
export const LOW_MEMORY_MB = 1024;
