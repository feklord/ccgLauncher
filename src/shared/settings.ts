/** Configurações do aplicativo. Código puro (sem Node nem DOM). */

import type { HibernateMinutes } from './hibernate';
import type { ThemeName } from './theme';

export const RESTORE_MODES = ['open', 'last', 'none'] as const;

/** O que reabrir quando o app inicia. */
export type RestoreMode = (typeof RESTORE_MODES)[number];

export const CLOSE_ACTIONS = ['tray', 'quit'] as const;

/** O que o X da janela principal faz. */
export type CloseAction = (typeof CLOSE_ACTIONS)[number];

export const MEMORY_MODES = ['performance', 'balanced', 'saver'] as const;

/** Quanto o app sacrifica de desempenho para gastar menos RAM. Vale a partir da próxima abertura. */
export type MemoryMode = (typeof MEMORY_MODES)[number];

export interface Settings {
  theme: ThemeName;
  memoryMode: MemoryMode;
  /** Minutos minimizada até a sessão ser fechada sozinha; 0 desliga. */
  hibernateMinutes: HibernateMinutes;
  restore: RestoreMode;
  closeAction: CloseAction;
  /** false até o usuário escolher o que o X faz; na primeira vez, perguntamos. */
  closeChosen: boolean;
  /** Tentar de novo, sozinho, sessões que travaram ou não carregaram. */
  autoRecover: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  restore: 'open',
  closeAction: 'tray',
  closeChosen: false,
  autoRecover: true,
  memoryMode: 'balanced',
  hibernateMinutes: 0,
  theme: 'roxo',
};

export const isRestoreMode = (value: unknown): value is RestoreMode =>
  (RESTORE_MODES as readonly unknown[]).includes(value);

export const isCloseAction = (value: unknown): value is CloseAction =>
  (CLOSE_ACTIONS as readonly unknown[]).includes(value);

export const isMemoryMode = (value: unknown): value is MemoryMode =>
  (MEMORY_MODES as readonly unknown[]).includes(value);
