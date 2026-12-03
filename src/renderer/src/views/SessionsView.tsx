import { useEffect, useState } from 'react';
import type { Game } from '../../../shared/library';
import { GRID_SIZES, type SessionState } from '../../../shared/session';
import { GameIcon } from '../components/GameIcon';
import { Icon, IconButton } from '../components/Icon';
import { OpenGameDialog } from '../components/OpenGameDialog';
import {
  ClearDialog,
  DeleteDialog,
  PickGameDialog,
  RenameDialog,
} from '../components/SessionDialogs';
import { SessionPanel } from '../components/SessionPanel';
import { StartCard } from '../components/StartCard';
import { errorMessage } from '../errors';
import { statusLabel } from '../status';
import { useMemory } from '../useMemory';
import { useChoice, useFlag } from '../usePreference';
import type { Sessions } from '../useSessions';

interface Props {
  data: Sessions;
  games: Game[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
  minimized: ReadonlySet<string>;
  onMinimize: (id: string) => void;
  /** Barra lateral recolhida para os jogos ocuparem a janela. */
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
  /** Jogo escolhido na barra lateral que ainda não tem sessão. */
  newSessionFor: Game | null;
  onNewSessionDone: () => void;
  onAddGame: () => void;
}

type Dialog =
  | { type: 'rename' | 'delete' | 'clear'; id: string }
  | { type: 'pick' }
  | { type: 'new'; game: Game }
  | null;

export function SessionsView(props: Props) {
  const { data, games, activeId, onSelect, expanded, onExpand, newSessionFor } = props;
  const [single, setSingle] = useFlag('ui.single-session');
  const [gridSize, setGridSize] = useChoice('ui.grid-size', GRID_SIZES, 4);
  const [ownDialog, setDialog] = useState<Dialog>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const dialog: Dialog = ownDialog ?? (newSessionFor ? { type: 'new', game: newSessionFor } : null);

  const { sessions } = data;
  const openCount = sessions.filter((s) => s.status !== 'closed').length;
  const memory = useMemory(openCount);
  const visible = sessions.filter((s) => !props.minimized.has(s.id));
  const active =
    visible.find((s) => s.id === activeId) ??
    visible.find((s) => s.status !== 'closed') ??
    visible[0] ??
    null;
  const gameOf = (session: SessionState): Game | undefined =>
    games.find((g) => g.id === session.gameId);

  // Na grade entram as sessões abertas (e a selecionada), uma página por vez.
  const candidates = visible.filter((s) => s.status !== 'closed' || s.id === active?.id);
  const index = candidates.findIndex((s) => s.id === active?.id);
  const start = Math.floor(Math.max(index, 0) / gridSize) * gridSize;
  const panels = single ? (active ? [active] : []) : candidates.slice(start, start + gridSize);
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

  const allMuted = sessions.length > 0 && sessions.every((s) => s.muted);
  const muteAll = () =>
    void run(() => Promise.all(sessions.map((s) => window.ccg.sessions.setMuted(s.id, !allMuted))));

  const reloadAll = () =>
    void run(() =>
      Promise.all(
        sessions.filter((s) => s.status !== 'closed').map((s) => window.ccg.sessions.reload(s.id)),
      ),
    );

  const target = dialog && 'id' in dialog ? sessions.find((s) => s.id === dialog.id) : undefined;
  const closeDialog = () => {
    setDialog(null);
    props.onNewSessionDone();
  };

  return (
    <section className="sessions">
      <h1 className="sr-only">Sessões</h1>

      {sessions.length > 0 && (
        <div className="topbar">
          <ul className="tabs" aria-label="Lista de sessões">
            {sessions.map((session) => {
              const game = gameOf(session);
              return (
                <li key={session.id}>
                  <button
                    type="button"
                    className={[
                      'tab',
                      session.id === active?.id ? 'active' : '',
                      props.minimized.has(session.id) ? 'minimized' : '',
                    ].join(' ')}
                    aria-current={session.id === active?.id}
                    title={`${game?.name ?? ''} — ${statusLabel(session.status)}`}
                    onClick={() => onSelect(session.id)}
                  >
                    <GameIcon name={game?.name ?? '?'} icon={game?.icon ?? null} />
                    <span>{session.name}</span>
                    {session.muted && <Icon name="muted" />}
                    <span className={`dot ${session.status}`} />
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
          {memory && (
            <span className="chip" data-testid="memory-total" title="Memória usada pelo app">
              {memory.totalMb} MB
            </span>
          )}
          <select
            className="grid-size"
            aria-label="Sessões por tela"
            title="Sessões por tela"
            value={gridSize}
            onChange={(e) => {
              setGridSize(Number(e.target.value));
              setSingle(false);
            }}
          >
            {GRID_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} por tela
              </option>
            ))}
          </select>
          <IconButton
            icon={single ? 'grid' : 'single'}
            label={single ? 'Ver em grade' : 'Ver uma'}
            onClick={() => setSingle(!single)}
          />
          <IconButton
            icon={allMuted ? 'muted' : 'sound'}
            label={allMuted ? 'Ativar som de todas' : 'Silenciar todas'}
            onClick={muteAll}
          />
          <IconButton icon="reload" label="Recarregar todas" onClick={reloadAll} />
          <IconButton
            icon={expanded ? 'collapse' : 'maximize'}
            label={expanded ? 'Mostrar menu' : 'Expandir jogo'}
            onClick={() => {
              if (active) onSelect(active.id);
              onExpand(!expanded);
            }}
          />
        </div>
      )}

      {data.warning && (
        <p className="warning banner" role="alert">
          {data.warning}
        </p>
      )}
      {(data.error ?? failure) && (
        <p className="error banner" role="alert">
          {data.error ?? failure}
        </p>
      )}

      {sessions.length === 0 ? (
        <StartCard
          games={games}
          onPick={(game) => setDialog({ type: 'new', game })}
          onAddGame={props.onAddGame}
        />
      ) : panels.length === 0 ? (
        <p className="all-minimized muted">
          Todas as sessões estão minimizadas e continuam rodando. Clique numa aba para trazer de
          volta.
        </p>
      ) : (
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
              onZoom={(step) => void run(() => window.ccg.sessions.zoom(session.id, step))}
              onMinimize={() => props.onMinimize(session.id)}
              onToggleSound={() =>
                void run(() => window.ccg.sessions.setMuted(session.id, !session.muted))
              }
              onReload={() => void run(() => window.ccg.sessions.reload(session.id))}
              onOpen={() => void run(() => window.ccg.sessions.open(session.id))}
              onClose={() => {
                onSelect(session.id);
                void run(() => window.ccg.sessions.close(session.id));
              }}
              onRename={() => setDialog({ type: 'rename', id: session.id })}
              onClear={() => setDialog({ type: 'clear', id: session.id })}
              onDelete={() => setDialog({ type: 'delete', id: session.id })}
            />
          ))}
        </div>
      )}

      {dialog?.type === 'rename' && target && (
        <RenameDialog session={target} onClose={closeDialog} />
      )}
      {dialog?.type === 'clear' && target && (
        <ClearDialog
          session={target}
          onClose={closeDialog}
          onConfirm={(what) => {
            closeDialog();
            onSelect(target.id);
            void run(() => window.ccg.sessions.clearData(target.id, what));
          }}
        />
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
