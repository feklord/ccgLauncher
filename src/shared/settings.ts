/** Configurações do aplicativo. Código puro (sem Node nem DOM). */

export const RESTORE_MODES = ['open', 'last', 'none'] as const;

/** O que reabrir quando o app inicia. */
export type RestoreMode = (typeof RESTORE_MODES)[number];

export interface Settings {
  restore: RestoreMode;
}

export const DEFAULT_SETTINGS: Settings = { restore: 'open' };

export const isRestoreMode = (value: unknown): value is RestoreMode =>
  (RESTORE_MODES as readonly unknown[]).includes(value);
