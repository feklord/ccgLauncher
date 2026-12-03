import { useEffect, useState } from 'react';
import type { Game } from '../../../shared/library';
import { GRID_SIZE, type SessionState } from '../../../shared/session';
import { GameIcon } from '../components/GameIcon';
import { Icon, IconButton } from '../components/Icon';
import { OpenGameDialog } from '../components/OpenGameDialog';
import { DeleteDialog, PickGameDialog, RenameDialog } from '../components/SessionDialogs';
import { SessionPanel } from '../components/SessionPanel';
import { errorMessage } from '../errors';
import { statusLabel } from '../status';
import { useGames } from '../useGames';
import { useMemory } from '../useMemory';
import { useFlag } from '../usePreference';
import type { Sessions } from '../useSessions';

interface Props {
  data: Sessions;
  activeId: string | null;
  onSelect: (id: string | null) => void;
  /** Menu lateral recolhido para os jogos ocuparem a janela. */
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
}

type Dialog =
  { type: 'rename' | 'delete'; id: string } | { type: 'pick' } | { type: 'new'; game: Game } | null;

export function SessionsView({ data, activeId, onSelect, expanded, onExpand }: Props) {
  const { games } = useGames();
  const [single, setSingle] = useFlag('ui.single-session');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const { sessions } = data;
  const openCount = sessions.filter((s) => s.status !== 'closed').length;
  const memory = useMemory(openCount);
  const active =
    sessions.find((s) => s.id === activeId) ??
    sessions.find((s) => s.status !== 'closed') ??
    sessions[0] ??
    null;
  const gameOf = (session: SessionState): Game | undefined =>
    games.find((g) => g.id === session.gameId);

  // Na grade entram as sessões abertas (e a selecionada), de quatro em quatro.
  const candidates = sessions.filter((s) => s.status !== 'closed' || s.id === active?.id);
  const index = candidates.findIndex((s) => s.id === active?.id);
  const start = Math.floor(Math.max(index, 0) / GRID_SIZE) * GRID_SIZE;
  const panels = single ? (active ? [active] : []) : candidates.slice(start, start + GRID_SIZE);
  const inGrid = panels.length > 1;

  const activeOpenId = active && active.status !== 'closed' ? active.id : null;
  useEffect(() => {
    if (activeOpenId) void window.ccg.sessions.setActive(activeOpenId);
  }, [activeOpenId]);

  async function run(action: () => Promise<unknown>) {
    setFailure(null);
    try {
      await action();
    } catch (error) {
      console.error(errorMessage(error));
      setFailure('A operação não pôde ser concluída.');
    }
  }

  const reloadAll = () =>
    void run(() =>
      Promise.all(
        sessions.filter((s) => s.status !== 'closed').map((s) => window.ccg.sessions.reload(s.id)),
      ),
    );

  const target = dialog && 'id' in dialog ? sessions.find((s) => s.id === dialog.id) : undefined;
  const closeDialog = () => setDialog(null);

  return (
    <section className="sessions">
      <header className="view-header">
        <h1>Sessões</h1>
        {sessions.length > 0 && (
          <span className="muted">
            {openCount} aberta(s) de {sessions.length}
            {memory && <span data-testid="memory-total"> · app usando {memory.totalMb} MB</span>}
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

      {sessions.length === 0 ? (
        <div className="empty-state">
          <p>Nenhuma sessão ainda.</p>
          <p className="muted">Abra um jogo pela Biblioteca para criar a primeira.</p>
        </div>
      ) : (
        <>
          <div className="tabbar">
            <ul className="tabs" aria-label="Lista de sessões">
              {sessions.map((session) => {
                const game = gameOf(session);
                return (
                  <li key={session.id}>
                    <button
                      type="button"
                      className={session.id === active?.id ? 'tab active' : 'tab'}
                      aria-current={session.id === active?.id}
                      title={`${game?.name ?? ''} — ${statusLabel(session.status)}`}
                      onClick={() => onSelect(session.id)}
                    >
                      <span className={`dot ${session.status}`} />
                      <GameIcon name={game?.name ?? '?'} icon={game?.icon ?? null} />
                      <span>{session.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <IconButton
              icon="plus"
              label="Adicionar sessão"
              onClick={() => setDialog({ type: 'pick' })}
            />
            <span className="spacer" />
            <button
              type="button"
              className="button ghost"
              aria-pressed={!single}
              onClick={() => setSingle(!single)}
            >
              <Icon name={single ? 'grid' : 'maximize'} />
              {single ? 'Ver em grade' : 'Ver uma'}
            </button>
            <button type="button" className="button ghost" onClick={reloadAll}>
              <Icon name="reload" />
              Recarregar todas
            </button>
            <button
              type="button"
              className="button"
              aria-pressed={expanded}
              onClick={() => {
                if (active) onSelect(active.id);
                onExpand(!expanded);
              }}
            >
              {expanded ? 'Mostrar menu' : 'Expandir jogo'}
            </button>
          </div>

          <div className={`panels count-${panels.length}`}>
            {panels.map((session) => (
              <SessionPanel
                key={session.id}
                session={session}
                game={gameOf(session)}
                active={session.id === active?.id}
                memoryMb={memory?.sessions[session.id]}
                inGrid={inGrid}
                covered={dialog !== null}
                onSelect={() => onSelect(session.id)}
                onToggleLayout={() => {
                  onSelect(session.id);
                  setSingle(inGrid);
                }}
                onReload={() => void run(() => window.ccg.sessions.reload(session.id))}
                onOpen={() => void run(() => window.ccg.sessions.open(session.id))}
                onClose={() => {
                  onSelect(session.id);
                  void run(() => window.ccg.sessions.close(session.id));
                }}
                onRename={() => setDialog({ type: 'rename', id: session.id })}
                onDelete={() => setDialog({ type: 'delete', id: session.id })}
              />
            ))}
          </div>
        </>
      )}

      {dialog?.type === 'rename' && target && (
        <RenameDialog session={target} onClose={closeDialog} />
      )}
      {dialog?.type === 'delete' && target && (
        <DeleteDialog
          session={target}
          onClose={closeDialog}
          onConfirm={() => {
            closeDialog();
            onSelect(null);
            void run(() => window.ccg.sessions.delete(target.id));
          }}
        />
      )}
      {dialog?.type === 'pick' && (
        <PickGameDialog
          games={games}
          onClose={closeDialog}
          onPick={(game) => setDialog({ type: 'new', game })}
        />
      )}
      {dialog?.type === 'new' && (
        <OpenGameDialog
          game={dialog.game}
          sessions={sessions.filter((s) => s.gameId === dialog.game.id)}
          onClose={closeDialog}
          onOpened={(id) => {
            closeDialog();
            onSelect(id);
          }}
        />
      )}
    </section>
  );
}
