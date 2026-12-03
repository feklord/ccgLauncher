import type { UpdateState } from '../../../shared/update';

function message(state: UpdateState): string {
  if (state.mode === 'off') return 'A atualização automática só funciona na versão instalada.';
  switch (state.status) {
    case 'checking':
      return 'Procurando atualizações…';
    case 'current':
      return 'Você está na versão mais nova.';
    case 'downloading':
      return `Baixando a versão ${state.version}… ${state.percent}%`;
    case 'ready':
      return state.mode === 'click'
        ? `A versão ${state.version} está pronta. Ela só é instalada quando você clicar.`
        : `A versão ${state.version} está pronta. Ela é instalada ao reiniciar ou ao sair do app.`;
    case 'installing':
      return `Instalando a versão ${state.version}… Se o sistema pedir sua senha, confirme na janela dele.`;
    case 'available':
      return `A versão ${state.version} está disponível. Baixe e instale pela página oficial.`;
    case 'error':
      return 'Não foi possível verificar agora. Confira a internet e tente de novo.';
    default:
      return state.mode === 'manual'
        ? 'O app avisa quando houver uma versão nova.'
        : 'Versões novas são baixadas sozinhas.';
  }
}

export function UpdatePanel({ state }: { state: UpdateState | null }) {
  if (!state) return null;
  const busy = ['checking', 'downloading', 'installing'].includes(state.status);
  return (
    <div className="setting update">
      <p role="status">{message(state)}</p>
      {state.status === 'ready' ? (
        <button
          type="button"
          className="button primary"
          onClick={() => void window.ccg.updates.install()}
        >
          Reiniciar e atualizar
        </button>
      ) : state.status === 'available' ? (
        <button
          type="button"
          className="button primary"
          onClick={() => void window.ccg.updates.openDownloads()}
        >
          Abrir página de download
        </button>
      ) : (
        state.mode !== 'off' && (
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => void window.ccg.updates.check()}
          >
            Procurar atualizações
          </button>
        )
      )}
    </div>
  );
}
