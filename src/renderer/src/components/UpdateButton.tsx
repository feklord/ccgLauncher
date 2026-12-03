import type { UpdateState } from '../../../shared/update';
import { Icon } from './Icon';

/** Botão verde no topo, ao lado dos botões da janela: um clique atualiza. */
export function UpdateButton({ state }: { state: UpdateState | null }) {
  if (state?.status !== 'ready' && state?.status !== 'available') return null;
  const ready = state.status === 'ready';
  const label = ready
    ? `Reiniciar e atualizar para ${state.version}`
    : `Baixar a versão ${state.version}`;
  return (
    <button
      type="button"
      className="update-button"
      aria-label={label}
      title={label}
      onClick={() =>
        void (ready ? window.ccg.updates.install() : window.ccg.updates.openDownloads())
      }
    >
      <Icon name="download" />
      Atualizar
    </button>
  );
}
