import { useState, type FormEvent } from 'react';
import type { Game } from '../../../shared/library';
import { SESSION_NAME_MAX, type SessionState } from '../../../shared/session';
import { GameArea } from '../components/GameArea';
import { GameIcon } from '../components/GameIcon';
import { Modal } from '../components/Modal';
import { errorMessage } from '../errors';
import { statusLabel } from '../status';
import type { Sessions } from '../useSessions';
import { useGames } from '../useGames';

interface Props {
  data: Sessions;
  activeId: string | null;
  onSelect: (id: string | null) => void;
  /** Painéis recolhidos para o jogo ocupar a janela. */
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
}

type Dialog = 'rename' | 'delete' | null;

export function SessionsView({ data, activeId, onSelect, expanded, onExpand }: Props) {
  const { games } = useGames();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const active =
    data.sessions.find((s) => s.id === activeId) ??
    data.sessions.find((s) => s.status !== 'closed') ??
    null;
  const gameOf = (session: SessionState): Game | undefined =>
    games.find((g) => g.id === session.gameId);
  const openCount = data.sessions.filter((s) => s.status !== 'closed').length;

  async function run(action: () => Promise<unknown>) {
    setFailure(null);
    try {
      await action();
    } catch (error) {
      console.error(errorMessage(error));
      setFailure('A operação não pôde ser concluída.');
    }
  }

  const select = (session: SessionState) => onSelect(session.id);
  const reopen = (session: SessionState) => void run(() => window.ccg.sessions.open(session.id));

  return (
    <section className="sessions">
      <header className="view-header">
        <h1>Sessões</h1>
        {data.sessions.length > 0 && (
          <span className="muted">
            {openCount} aberta(s) de {data.sessions.length}
          </span>
        )}
      </header>

      {data.warning && (
        <p className="warning" role="alert">
          {data.warning}
        </p>
      )}
      {(data.error ?? failure) && (
        <p className="error" role="alert">
          {data.error ?? failure}
        </p>
      )}

      {data.sessions.length === 0 ? (
        <div className="empty-state">
          <p>Nenhuma sessão ainda.</p>
          <p className="muted">Abra um jogo pela Biblioteca para criar a primeira.</p>
        </div>
      ) : (
        <div className="sessions-layout">
          <ul className="session-list" aria-label="Lista de sessões">
            {data.sessions.map((session) => {
              const game = gameOf(session);
              return (
                <li key={session.id}>
                  <button
                    type="button"
                    className={session.id === active?.id ? 'session-item active' : 'session-item'}
                    aria-current={session.id === active?.id}
                    onClick={() => select(session)}
                  >
                    <GameIcon name={game?.name ?? '?'} icon={game?.icon ?? null} />
                    <span className="game-text">
                      <strong>{session.name}</strong>
                      <span className="muted">{game?.name}</span>
                    </span>
                    <span className={`dot ${session.status}`} title={statusLabel(session.status)} />
                  </button>
                </li>
              );
            })}
          </ul>

          {active ? (
            <div className="session-panel">
              <div className="session-toolbar">
                {expanded ? (
                  // Com a lista escondida, a troca de sessão acontece aqui.
                  <select
                    aria-label="Trocar de sessão"
                    value={active.id}
                    onChange={(e) => onSelect(e.target.value)}
                  >
                    {data.sessions.map((session) => (
                      <option key={session.id} value={session.id}>
                        {session.name} — {gameOf(session)?.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <strong>{active.name}</strong>
                )}
                <span className="muted" role="status">
                  {statusLabel(active.status)}
                </span>
                <span className="spacer" />
                <button
                  type="button"
                  className="button"
                  aria-pressed={expanded}
                  onClick={() => {
                    onSelect(active.id);
                    onExpand(!expanded);
                  }}
                >
                  {expanded ? 'Mostrar menu' : 'Expandir jogo'}
                </button>
                {active.status !== 'closed' && (
                  <>
                    <button
                      type="button"
                      className="button ghost"
                      onClick={() => void run(() => window.ccg.sessions.reload(active.id))}
                    >
                      Recarregar
                    </button>
                    <button
                      type="button"
                      className="button ghost"
                      title="Libera memória e mantém o login"
                      onClick={() => {
                        onSelect(active.id);
                        void run(() => window.ccg.sessions.close(active.id));
                      }}
                    >
                      Fechar
                    </button>
                  </>
                )}
                <button type="button" className="button ghost" onClick={() => setDialog('rename')}>
                  Renomear
                </button>
                <button
                  type="button"
                  className="button ghost danger"
                  onClick={() => setDialog('delete')}
                >
                  Excluir
                </button>
              </div>

              {/* A página do jogo cobre o HTML: ela só aparece sem diálogos nem erros. */}
              {(active.status === 'ready' || active.status === 'loading') && dialog === null ? (
                <GameArea sessionId={active.id} />
              ) : (
                <div className="game-area placeholder">
                  {active.status === 'closed' && (
                    <>
                      <p>Sessão fechada. O login continua salvo.</p>
                      <button
                        type="button"
                        className="button primary"
                        onClick={() => reopen(active)}
                      >
                        Abrir sessão
                      </button>
                    </>
                  )}
                  {(active.status === 'error' || active.status === 'crashed') && (
                    <>
                      <p className="error" role="alert">
                        {active.error}
                      </p>
                      <button
                        type="button"
                        className="button primary"
                        onClick={() => void run(() => window.ccg.sessions.reload(active.id))}
                      >
                        Tentar novamente
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="game-area placeholder">
              <p className="muted">Selecione uma sessão.</p>
            </div>
          )}
        </div>
      )}

      {active && dialog === 'rename' && (
        <RenameDialog session={active} onClose={() => setDialog(null)} />
      )}
      {active && dialog === 'delete' && (
        <Modal title="Excluir sessão" onClose={() => setDialog(null)}>
          <p>
            Excluir <strong>{active.name}</strong>? O login e todos os dados salvos desta sessão
            serão apagados. Isso não pode ser desfeito.
          </p>
          <div className="actions">
            <button
              type="button"
              className="button ghost"
              autoFocus
              onClick={() => setDialog(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="button danger"
              onClick={() => {
                setDialog(null);
                onSelect(null);
                void run(() => window.ccg.sessions.delete(active.id));
              }}
            >
              Excluir sessão
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

function RenameDialog({ session, onClose }: { session: SessionState; onClose: () => void }) {
  const [name, setName] = useState(session.name);
  const [failure, setFailure] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await window.ccg.sessions.rename(session.id, name);
      onClose();
    } catch (error) {
      setFailure(errorMessage(error));
    }
  }

  return (
    <Modal title="Renomear sessão" onClose={onClose}>
      <form onSubmit={(event) => void submit(event)}>
        <label>
          Nome da sessão
          <input
            autoFocus
            value={name}
            maxLength={SESSION_NAME_MAX}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {failure && <p className="error">{failure}</p>}
        <div className="actions">
          <button type="button" className="button ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button primary" disabled={!name.trim()}>
            Salvar
          </button>
        </div>
      </form>
    </Modal>
  );
}
