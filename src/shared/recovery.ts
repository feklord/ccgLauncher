/** Quando tentar de novo, sozinho, uma sessão que falhou. Código puro. */

export type FailureKind = 'error' | 'crashed';

/** Falha de carregamento costuma ser a internet: insiste, cada vez mais devagar. */
const LOAD_DELAYS = [5, 15, 30, 60];
/** Travamento repetido indica problema real: desiste após poucas tentativas. */
const CRASH_DELAYS = [3, 10, 30];

/** Segundos até a tentativa de número `attempt` (começa em 0); null = parar. */
export function retryDelay(kind: FailureKind, attempt: number): number | null {
  if (kind === 'crashed') return CRASH_DELAYS[attempt] ?? null;
  return LOAD_DELAYS[Math.min(attempt, LOAD_DELAYS.length - 1)]!;
}

/** Tempo funcionando bem, em segundos, para esquecer travamentos anteriores. */
export const STABLE_AFTER = 120;
