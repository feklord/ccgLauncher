import { useEffect, useState } from 'react';
import type { SessionGroup } from '../../../shared/groups';
import type { Game } from '../../../shared/library';
import type { UpdateState } from '../../../shared/update';
import { GRID_SIZES, LOW_MEMORY_MB, type SessionState } from '../../../shared/session';
import { Dashboard } from '../components/Dashboard';
import { GroupsDialog } from '../components/GroupsDialog';
import { Inspector } from '../components/Inspector';
import { IconButton } from '../components/Icon';
import { OpenGameDialog } from '../components/OpenGameDialog';
import {
  ClearDialog,
  DeleteDialog,
  PickGameDialog,
  RenameDialog,
} from '../components/SessionDialogs';
import { SessionPanel } from '../components/SessionPanel';
import { SessionTabs } from '../components/SessionTabs';
import { StartCard } from '../components/StartCard';
import { UpdateButton } from '../components/UpdateButton';
import { errorMessage } from '../errors';
import { useActivity } from '../useActivity';
import { useMemory } from '../useMemory';
import { useChoice } from '../usePreference';
import { activeOf, type Sessions } from '../useSessions';

interface Props {
  data: Sessions;
  games: Game[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
  minimized: ReadonlySet<string>;
  onMinimize: (id: string) => void;
  /** Deixa na grade só estas sessões; as outras ficam minimizadas. */
  onShowOnly: (ids: string[]) => void;
  onCloseTab: (id: string) => void;
  updates: UpdateState | null;
  /** Barra lateral recolhida para os jogos ocuparem a janela. */
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
  /** Jogo escolhido na barra lateral que ainda não tem sessão. */
  newSessionFor: Game | null;
  onNewSessionDone: () => void;
  onAddGame: () => void;
  /** Uma sessão por vez, com as abas no topo. */
  single: boolean;
  onSingle: (single: boolean) => void;
  dashboard: boolean;
  onDashboard: (dashboard: boolean) => void;
}

const INSPECTOR_KEY = 'ui.inspector';
/** Em janelas menores que isto o painel da conta começa fechado, para não apertar os jogos. */
const INSPECTOR_FROM = 1200;

type Dialog =
  | { type: 'rename' | 'delete' | 'clear'; id: string }
  | { type: 'pick' | 'groups' }
  | { type: 'new'; game: Game }
  | null;

export function SessionsView(props: Props) {
  const { data, games, activeId, onSelect, expanded, onExpand, newSessionFor } = props;
  const { single, onSingle: setSingle, dashboard, onDashboard } = props;
  const [inspector, setInspector] = useState(() => {
    const saved = localStorage.getItem(INSPECTOR_KEY);
    return saved === null ? window.innerWidth >= INSPECTOR_FROM : saved === '1';
  });
  const [gridSize, setGridSize] = useChoice('ui.grid-size', GRID_SIZES, 4);
  const [ownDialog, setDialog] = useState<Dialog>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const dialog: Dialog = ownDialog ?? (newSessionFor ? { type: 'new', game: newSessionFor } : null);

  const { sessions } = data;
  const openCount = sessions.filter((s) => s.status !== 'closed').length;
  const memory = useMemory(openCount);
  const activity = useActivity(sessions);
  const toggleInspector = () => {
    localStorage.setItem(INSPECTOR_KEY, inspector ? '0' : '1');
    setInspector(!inspector);
  };
  const power = (ids: string[], on: boolean) =>
    void run(async () => {
      for (const id of ids) await window.ccg.sessions[on ? 'open' : 'close'](id);
    });
  const showTabs = !dashboard && (single || expanded);
  const low = typeof memory?.freeMb === 'number' && memory.freeMb < LOW_MEMORY_MB;
  const visible = sessions.filter((s) => !props.minimized.has(s.id));
  const active = activeOf(sessions, activeId, props.minimized);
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

  function openGroup(group: SessionGroup) {
    closeDialog();
    props.onShowOnly(group.sessions);
    // Uma grade em que o grupo inteiro caiba, quando existir.
    setGridSize(GRID_SIZES.find((size) => size >= group.sessions.length) ?? GRID_SIZES.at(-1)!);
    setSingle(group.sessions.length === 1);
    void run(async () => {
      for (const id of group.sessions) await window.ccg.sessions.open(id);
    });
  }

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
          {showTabs ? (
            <SessionTabs
              sessions={sessions}
              gameOf={gameOf}
              activeId={active?.id ?? null}
              minimized={props.minimized}
              onSelect={onSelect}
              onClose={props.onCloseTab}
              onReorder={(ids) => void run(() => window.ccg.sessions.reorder(ids))}
            />
          ) : (
            <span className="topbar-title">
              {dashboard ? 'Painel' : active && gameOf(active)?.name}
            </span>
          )}
          <IconButton
            icon="plus"
            label="Adicionar sessão"
            onClick={() => setDialog({ type: 'pick' })}
          />
          <IconButton icon="groups" label="Grupos" onClick={() => setDialog({ type: 'groups' })} />
          <span className="spacer" />
          {memory && (
            <span
              className={low ? 'chip low' : 'chip'}
              data-testid="memory-total"
              title={
                low
                  ? `O computador está com pouca memória livre (${memory.freeMb} MB). Feche sessões que não está usando.`
                  : memory.freeMb === null
                    ? 'Memória usada pelo app'
                    : `Memória usada pelo app. Livre no computador: ${memory.freeMb} MB`
              }
            >
              {memory.totalMb} MB
              {low && ' · PC com pouca memória'}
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
            icon="dashboard"
            label="Painel"
            pressed={dashboard}
            onClick={() => onDashboard(!dashboard)}
          />
          <IconButton
            icon={single ? 'grid' : 'single'}
            label={single ? 'Ver em grade' : 'Ver uma'}
            onClick={() => {
              onDashboard(false);
              setSingle(!single);
            }}
          />
          <IconButton
            icon={allMuted ? 'muted' : 'sound'}
            label={allMuted ? 'Ativar som de todas' : 'Silenciar todas'}
            onClick={muteAll}
          />
          <IconButton icon="reload" label="Recarregar todas" onClick={reloadAll} />
          <IconButton
            icon="details"
            label="Detalhes da conta"
            pressed={inspector}
            onClick={toggleInspector}
          />
          <IconButton
            icon={expanded ? 'collapse' : 'maximize'}
            label={expanded ? 'Mostrar menu' : 'Expandir jogo'}
            onClick={() => {
              if (active) onSelect(active.id);
              onExpand(!expanded);
            }}
          />
          <UpdateButton state={props.updates} />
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

      <div className="sessions-body">
        {sessions.length === 0 ? (
          <StartCard
            games={games}
            onPick={(game) => setDialog({ type: 'new', game })}
            onAddGame={props.onAddGame}
          />
        ) : dashboard ? (
          <Dashboard
            sessions={sessions}
            games={games}
            memory={memory}
            activity={activity}
            onPower={power}
            onView={(id) => {
              onDashboard(false);
              onSelect(id);
            }}
          />
        ) : panels.length === 0 ? (
          <p className="all-minimized muted">
            Todas as sessões estão minimizadas e continuam rodando. Clique numa conta para trazer de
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
                onVolume={(volume) =>
                  void run(() => window.ccg.sessions.setVolume(session.id, volume))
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
        {inspector && !expanded && !dashboard && active && (
          <Inspector
            session={active}
            game={gameOf(active)}
            activity={activity[active.id]}
            samples={memory?.history[active.id] ?? []}
            onReload={() => void run(() => window.ccg.sessions.reload(active.id))}
            onToggleSound={() =>
              void run(() => window.ccg.sessions.setMuted(active.id, !active.muted))
            }
            onFocus={() => {
              onSelect(active.id);
              setSingle(true);
            }}
            onPower={() => {
              onSelect(active.id);
              power([active.id], active.status === 'closed');
            }}
          />
        )}
      </div>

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
      {dialog?.type === 'groups' && (
        <GroupsDialog
          sessions={sessions}
          games={games}
          initial={visible.filter((s) => s.status !== 'closed').map((s) => s.id)}
          onOpen={openGroup}
          onClose={closeDialog}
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
