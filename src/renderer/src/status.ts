import type { SessionStatus } from '../../shared/session';

const LABELS: Record<SessionStatus, string> = {
  closed: 'Fechada',
  loading: 'Carregando…',
  ready: 'Aberta',
  error: 'Erro',
  crashed: 'Travou',
};

export const statusLabel = (status: SessionStatus): string => LABELS[status];
