import { useState } from 'react';
import type { Game } from '../../shared/library';
import { neighborTab, type TabShortcut } from '../../shared/tabs';
import { Dock, type ViewId } from './components/Dock';
import { UpdateButton } from './components/UpdateButton';
import { useGames } from './useGames';
import { useHibernation } from './useHibernation';
import { useFlag } from './usePreference';
import { activeOf, useSessions } from './useSessions';
import { useShortcuts } from './useShortcuts';
import { useUpdates } from './useUpdates';
import { LibraryView } from './views/LibraryView';
import { SessionsView } from './views/SessionsView';
import { SettingsView, type SectionId } from './views/SettingsView';

export function App() {
  const [view, setView] = useState<ViewId>('library');
  const [activeSession, setActiveSession] = useState<string | null>(null);
  const [expanded, setExpanded] = useFlag('ui.expanded-game');
  /** Pedidos da barra lateral às telas: criar sessão de um jogo, ou cadastrar um jogo. */
  const [newSessionFor, setNewSessionFor] = useState<Game | null>(null);
  const [addingGame, setAddingGame] = useState(false);
  const library = useGames();
  const updates = useUpdates();
  const [section, setSection] = useState<SectionId>('general');
  /** Sessões fora da grade, mas ainda rodando. */
  const [minimized, setMinimized] = useState<ReadonlySet<string>>(new Set());
  /** Visão geral no lugar das páginas dos jogos. */
  const [dashboard, setDashboard] = useState(false);
  const [single, setSingle] = useFlag('ui.single-session');
  /** Selecionar uma sessão sempre a traz de volta à grade. */
  const select = (id: string | null) => {
    setActiveSession(id);
    if (id) setMinimized((set) => new Set([...set].filter((other) => other !== id)));
  };
  const minimize = (id: string) => {
    setMinimized((set) => new Set([...set, id]));
    if (activeSession === id) setActiveSession(null);
  };
  const showOnly = (ids: string[]) => {
    const wanted = new Set(ids);
    setMinimized(new Set(sessions.sessions.filter((s) => !wanted.has(s.id)).map((s) => s.id)));
    setActiveSession(ids[0] ?? null);
  };
  const openSettings = (target: SectionId) => {
    setSection(target);
    setView('settings');
  };
  const showSession = (id: string) => {
    select(id);
    setDashboard(false);
    setView('sessions');
  };
  // Mostra a sessão reaberta ao iniciar ou a de uma notificação clicada.
  const sessions = useSessions(showSession);

  // Só vale na tela de sessões: as outras sempre mostram a barra.
  const wide = expanded && view === 'sessions' && sessions.sessions.length > 0;

  /** Desliga a sessão (o login fica salvo) e, se era a atual, passa para a vizinha. */
  function closeTab(id: string) {
    if (activeOf(sessions.sessions, activeSession, minimized)?.id === id) {
      select(neighborTab(sessions.sessions, id)?.id ?? null);
    }
    void window.ccg.sessions.close(id).catch((error: unknown) => console.error(error));
  }

  function shortcut(pressed: TabShortcut) {
    const list = sessions.sessions;
    // Com um diálogo aberto, o teclado é dele.
    if (list.length === 0 || document.querySelector('dialog[open]')) return;
    const current = activeOf(list, activeSession, minimized);
    if (pressed.type === 'close') {
      if (view === 'sessions' && current && current.status !== 'closed') closeTab(current.id);
      return;
    }
    const at = list.findIndex((s) => s.id === current?.id);
    const target =
      pressed.type === 'select'
        ? list[pressed.index]
        : pressed.type === 'last'
          ? list.at(-1)
          : list[(at + pressed.delta + list.length) % list.length];
    if (target) showSession(target.id);
  }
  useShortcuts(shortcut);
  useHibernation(minimized, sessions.sessions);

  function addGame() {
    setAddingGame(true);
    setView('library');
  }

  /** Atalho de um jogo: vai até uma sessão dele, ou oferece criar a primeira. */
  function play(game: Game) {
    const own = sessions.sessions.filter((s) => s.gameId === game.id);
    const target =
      own.find((s) => s.id === activeSession) ?? own.find((s) => s.status !== 'closed') ?? own[0];
    if (target) select(target.id);
    else setNewSessionFor(game);
    setDashboard(false);
    setView('sessions');
  }

  function newSession(game: Game) {
    setNewSessionFor(game);
    setView('sessions');
  }

  // Sem abas no topo (grade e Painel), a lista de contas da barra lateral é a navegação.
  const tabs = view === 'sessions' && !dashboard && (single || wide);
  const current = activeOf(sessions.sessions, activeSession, minimized);

  return (
    <div className={wide ? 'shell wide' : 'shell'}>
      <Dock
        view={view}
        games={library.games}
        sessions={sessions.sessions}
        activeId={view === 'sessions' ? (current?.id ?? null) : null}
        minimized={minimized}
        listsSessions={!tabs}
        onNavigate={setView}
        onPlay={play}
        onSelectSession={showSession}
        onNewSession={newSession}
        onAddGame={addGame}
      />
      <div className="stage">
        {/* Telas sem abas ganham uma faixa para arrastar a janela. */}
        {!(view === 'sessions' && sessions.sessions.length > 0) && (
          <div className="titlebar">
            ccgLauncher
            <span className="spacer" />
            <UpdateButton state={updates} />
          </div>
        )}
        <main className={view === 'sessions' ? 'content flush' : 'content'}>
          {view === 'library' && (
            <LibraryView
              library={library}
              sessions={sessions.sessions}
              adding={addingGame}
              onAddingDone={() => setAddingGame(false)}
              onSessionOpened={showSession}
              onSettings={openSettings}
            />
          )}
          {view === 'sessions' && (
            <SessionsView
              data={sessions}
              games={library.games}
              activeId={activeSession}
              onSelect={select}
              minimized={minimized}
              onMinimize={minimize}
              onShowOnly={showOnly}
              onCloseTab={closeTab}
              updates={updates}
              expanded={wide}
              onExpand={setExpanded}
              newSessionFor={newSessionFor}
              onNewSessionDone={() => setNewSessionFor(null)}
              onAddGame={addGame}
              single={single}
              onSingle={setSingle}
              dashboard={dashboard}
              onDashboard={setDashboard}
            />
          )}
          {view === 'settings' && (
            <SettingsView section={section} onSection={setSection} updates={updates} />
          )}
        </main>
      </div>
    </div>
  );
}
