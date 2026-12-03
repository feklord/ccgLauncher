/** Hibernação: fechar sozinha uma sessão minimizada há muito tempo. Código puro. */

/** Minutos até hibernar; 0 desliga. */
export const HIBERNATE_OPTIONS = [0, 15, 30, 60] as const;

export type HibernateMinutes = (typeof HIBERNATE_OPTIONS)[number];

export const isHibernateMinutes = (value: unknown): value is HibernateMinutes =>
  (HIBERNATE_OPTIONS as readonly unknown[]).includes(value);

/** Quais sessões já passaram do prazo, dado o instante em que cada uma foi minimizada. */
export function dueToHibernate(
  since: ReadonlyMap<string, number>,
  now: number,
  minutes: HibernateMinutes,
): string[] {
  if (minutes === 0) return [];
  return [...since].filter(([, at]) => now - at >= minutes * 60_000).map(([id]) => id);
}
