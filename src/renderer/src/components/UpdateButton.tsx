import type { UpdateState } from '../../../shared/update';
import { Icon } from './Icon';

/** Botão verde no topo, ao lado dos botões da janela: um clique atualiza. */
export function UpdateButton({ state }: { state: UpdateState | null }) {
  const status = state?.status;
  if (status !== 'ready' && status !== 'available' && status !== 'installing') return null;
  const installing = status === 'installing';
  const ready = status === 'ready';
  const label = installing
    ? `Instalando a versão ${state?.version}`
    : ready
      ? `Reiniciar e atualizar para ${state?.version}`
      : `Baixar a versão ${state?.version}`;
  return (
    <button
      type="button"
      className="update-button"
      aria-label={label}
      title={label}
      disabled={installing}
      onClick={() =>
        void (ready ? window.ccg.updates.install() : window.ccg.updates.openDownloads())
      }
    >
      <Icon name="download" />
      {installing ? 'Instalando…' : 'Atualizar'}
    </button>
  );
}
