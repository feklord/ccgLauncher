import { useState } from 'react';
import type { Game } from '../../shared/library';
import { Dock, type ViewId } from './components/Dock';
import { useGames } from './useGames';
import { useFlag } from './usePreference';
import { useSessions } from './useSessions';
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
  const newVersion =
    updates?.status === 'ready' || updates?.status === 'available' ? updates.version : null;
  /** Sessões fora da grade, mas ainda rodando. */
  const [minimized, setMinimized] = useState<ReadonlySet<string>>(new Set());
  /** Selecionar uma sessão sempre a traz de volta à grade. */
  const select = (id: string | null) => {
    setActiveSession(id);
    if (id) setMinimized((set) => new Set([...set].filter((other) => other !== id)));
  };
  const minimize = (id: string) => {
    setMinimized((set) => new Set([...set, id]));
    if (activeSession === id) setActiveSession(null);
  };
  const showSession = (id: string) => {
    select(id);
    setView('sessions');
  };
  // Mostra a sessão reaberta ao iniciar ou a de uma notificação clicada.
  const sessions = useSessions(showSession);

  // Só vale na tela de sessões: as outras sempre mostram a barra.
  const wide = expanded && view === 'sessions' && sessions.sessions.length > 0;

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
    setView('sessions');
  }

  return (
    <div className={wide ? 'shell wide' : 'shell'}>
      <Dock
        view={view}
        games={library.games}
        sessions={sessions.sessions}
        onNavigate={setView}
        onPlay={play}
        onAddGame={addGame}
        update={newVersion}
        onShowUpdate={() => {
          setSection('about');
          setView('settings');
        }}
      />
      <div className="stage">
        {/* Telas sem abas ganham uma faixa para arrastar a janela. */}
        {!(view === 'sessions' && sessions.sessions.length > 0) && (
          <div className="titlebar">ccgLauncher</div>
        )}
        <main className={view === 'sessions' ? 'content flush' : 'content'}>
          {view === 'library' && (
            <LibraryView
              library={library}
              sessions={sessions.sessions}
              adding={addingGame}
              onAddingDone={() => setAddingGame(false)}
              onSessionOpened={showSession}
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
              expanded={wide}
              onExpand={setExpanded}
              newSessionFor={newSessionFor}
              onNewSessionDone={() => setNewSessionFor(null)}
              onAddGame={addGame}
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
