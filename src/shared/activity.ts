/** Tempo ligado, quedas e histórico de cada sessão. Código puro. */

export type ActivityKind = 'error' | 'crashed' | 'back';

export interface ActivityEvent {
  at: number;
  kind: ActivityKind;
  /** Em 'back': quanto tempo ficou fora. */
  seconds?: number;
  /** Em 'back': voltou sem o usuário fazer nada. */
  auto?: boolean;
}

export interface SessionActivity {
  /** Tempo conectada hoje. */
  uptimeMs: number;
  /** Quedas de hoje. */
  drops: number;
  /** Mais recentes primeiro. */
  events: ActivityEvent[];
}

export const EVENTS_MAX = 20;

/** Intervalo maior que isto entre duas contagens é computador suspenso: não conta como ligado. */
export const GAP_MAX_MS = 5 * 60_000;

export const emptyActivity = (): SessionActivity => ({ uptimeMs: 0, drops: 0, events: [] });

/** Dia no fuso do computador (AAAA-MM-DD). */
export function dayOf(now: number): string {
  const d = new Date(now);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'menos de 1 min';
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}
