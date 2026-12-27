import { useEffect, useState } from 'react';
import { useLogo } from '../theme';
import type { Game } from '../../../shared/library';
import type { SessionState } from '../../../shared/session';
import { statusLabel } from '../status';
import { GameIcon } from './GameIcon';
import { Icon, type IconName } from './Icon';
import { RecoveredNotice } from './RecoveredNotice';

export type ViewId = 'library' | 'sessions' | 'settings';

interface Props {
  view: ViewId;
  games: Game[];
  sessions: SessionState[];
  /** Conta em destaque na tela de sessões. */
  activeId: string | null;
  minimized: ReadonlySet<string>;
  /** true quando a lista de contas é a navegação (sem abas no topo). */
  listsSessions: boolean;
  onNavigate: (view: ViewId) => void;
  onPlay: (game: Game) => void;
  onSelectSession: (id: string) => void;
  onNewSession: (game: Game) => void;
  onAddGame: () => void;
}

const COLLAPSED_KEY = 'ui.collapsed-games';

function readCollapsed(): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]');
    return new Set(Array.isArray(saved) ? saved.filter((v) => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

/** Barra lateral: telas do app e os jogos, cada um com as suas contas. */
export function Dock(props: Props) {
  const { view, games, sessions } = props;
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const logo = useLogo();

  useEffect(() => {
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...collapsed]));
  }, [collapsed]);

  const toggle = (id: string) =>
    setCollapsed((set) => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const item = (id: ViewId, icon: IconName, label: string) => (
    <button
      type="button"
      className={view === id ? 'dock-button active' : 'dock-button'}
      aria-current={view === id ? 'page' : undefined}
      onClick={() => props.onNavigate(id)}
    >
      <Icon name={icon} />
      <span>{label}</span>
    </button>
  );

  return (
    <aside className="dock">
      <div className="dock-brand" title="ccgLauncher · Crazy Cow Gaming">
        <img className="dock-logo" src={logo} alt="" />
        <strong>ccgLauncher</strong>
      </div>
      <nav aria-label="Navegação principal">
        {item('sessions', 'grid', 'Sessões')}
        {item('library', 'library', 'Biblioteca')}
      </nav>
      <div className="dock-games" role="group" aria-label="Jogos">
        {games.map((game) => {
          const own = sessions.filter((s) => s.gameId === game.id);
          const running = own.filter((s) => s.status !== 'closed').length;
          const open = !collapsed.has(game.id);
          return (
            <div key={game.id} className="dock-group">
              <div className="dock-group-head">
                <button
                  type="button"
                  className="dock-fold"
                  aria-expanded={open}
                  aria-label={`${open ? 'Recolher' : 'Expandir'} contas de ${game.name}`}
                  onClick={() => toggle(game.id)}
                >
                  {open ? '▾' : '▸'}
                </button>
                <button
                  type="button"
                  className="dock-game"
                  aria-label={`Jogar ${game.name}`}
                  title={game.name}
                  onClick={() => props.onPlay(game)}
                >
                  <GameIcon name={game.name} icon={game.icon} />
                  <span>{game.name}</span>
                </button>
                {own.length > 0 && (
                  <span className={running > 0 ? 'dock-count on' : 'dock-count'}>
                    {running}/{own.length}
                  </span>
                )}
              </div>
              {open && (
                <ul
                  className="dock-accounts"
                  aria-label={props.listsSessions ? `Contas de ${game.name}` : undefined}
                >
                  {own.map((session) => (
                    <li key={session.id}>
                      <button
                        type="button"
                        className={[
                          'account',
                          session.id === props.activeId ? 'active' : '',
                          props.minimized.has(session.id) ? 'minimized' : '',
                          session.status === 'closed' ? 'off' : '',
                        ].join(' ')}
                        aria-current={session.id === props.activeId}
                        title={statusLabel(session.status)}
                        onClick={() => props.onSelectSession(session.id)}
                      >
                        <span className={`dot ${session.status}`} />
                        <span>{session.name}</span>
                        {session.muted && <Icon name="muted" />}
                      </button>
                    </li>
                  ))}
                  <li>
                    <button
                      type="button"
                      className="account new"
                      aria-label={`Nova conta em ${game.name}`}
                      onClick={() => props.onNewSession(game)}
                    >
                      <Icon name="plus" />
                      <span>Nova conta</span>
                    </button>
                  </li>
                </ul>
              )}
            </div>
          );
        })}
        <button type="button" className="dock-button dashed" onClick={props.onAddGame}>
          <Icon name="plus" />
          <span>Novo jogo</span>
        </button>
      </div>
      <RecoveredNotice sessions={sessions} onSelect={props.onSelectSession} />
      {item('settings', 'gear', 'Configurações')}
    </aside>
  );
}
