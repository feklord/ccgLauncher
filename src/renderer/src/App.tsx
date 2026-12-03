import { useState } from 'react';
import logo from '../../../resources/icon.png';
import { useFlag } from './usePreference';
import { useSessions } from './useSessions';
import { LibraryView } from './views/LibraryView';
import { SessionsView } from './views/SessionsView';
import { SettingsView } from './views/SettingsView';

type ViewId = 'library' | 'sessions' | 'settings';

const NAV: { id: ViewId; label: string }[] = [
  { id: 'library', label: 'Biblioteca' },
  { id: 'sessions', label: 'Sessões' },
  { id: 'settings', label: 'Configurações' },
];

export function App() {
  const [view, setView] = useState<ViewId>('library');
  const [activeSession, setActiveSession] = useState<string | null>(null);
  const [expanded, setExpanded] = useFlag('ui.expanded-game');
  // Mostra a sessão reaberta ao iniciar ou a de uma notificação clicada.
  const sessions = useSessions((id) => {
    setActiveSession(id);
    setView('sessions');
  });

  // Só vale na tela de sessões: as outras sempre mostram o menu.
  const wide = expanded && view === 'sessions' && sessions.sessions.length > 0;

  return (
    <div className={wide ? 'shell wide' : 'shell'}>
      <aside className="sidebar">
        <div className="brand">
          <img src={logo} alt="" />
          <span>
            ccgLauncher
            <small>Crazy Cow Gaming</small>
          </span>
        </div>
        <nav aria-label="Navegação principal">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === view ? 'nav-item active' : 'nav-item'}
              aria-current={item.id === view ? 'page' : undefined}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="content">
        {view === 'library' && (
          <LibraryView
            sessions={sessions.sessions}
            onSessionOpened={(id) => {
              setActiveSession(id);
              setView('sessions');
            }}
          />
        )}
        {view === 'sessions' && (
          <SessionsView
            data={sessions}
            activeId={activeSession}
            onSelect={setActiveSession}
            expanded={wide}
            onExpand={setExpanded}
          />
        )}
        {view === 'settings' && <SettingsView />}
      </main>
    </div>
  );
}
