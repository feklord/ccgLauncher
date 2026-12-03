import logo from '../../../../resources/icon.png';
import type { Game } from '../../../shared/library';
import type { SessionState } from '../../../shared/session';
import { GameIcon } from './GameIcon';
import { Icon, type IconName } from './Icon';

export type ViewId = 'library' | 'sessions' | 'settings';

interface Props {
  view: ViewId;
  games: Game[];
  sessions: SessionState[];
  onNavigate: (view: ViewId) => void;
  onPlay: (game: Game) => void;
  onAddGame: () => void;
  /** Versão nova pronta ou disponível. */
  update: string | null;
  onShowUpdate: () => void;
}

/** Barra estreita à esquerda: telas do app e atalhos dos jogos. */
export function Dock({ view, games, sessions, onNavigate, onPlay, onAddGame, ...rest }: Props) {
  const item = (id: ViewId, icon: IconName, label: string) => (
    <button
      type="button"
      className={view === id ? 'dock-button active' : 'dock-button'}
      aria-label={label}
      aria-current={view === id ? 'page' : undefined}
      title={label}
      onClick={() => onNavigate(id)}
    >
      <Icon name={icon} />
    </button>
  );

  return (
    <aside className="dock">
      <img className="dock-logo" src={logo} alt="" title="ccgLauncher · Crazy Cow Gaming" />
      <nav aria-label="Navegação principal">
        {item('sessions', 'grid', 'Sessões')}
        {item('library', 'library', 'Biblioteca')}
      </nav>
      <div className="dock-games" role="group" aria-label="Jogos">
        {games.map((game) => {
          const running = sessions.some((s) => s.gameId === game.id && s.status !== 'closed');
          return (
            <button
              key={game.id}
              type="button"
              className="dock-button"
              aria-label={`Jogar ${game.name}`}
              title={running ? `${game.name} (rodando)` : game.name}
              onClick={() => onPlay(game)}
            >
              <GameIcon name={game.name} icon={game.icon} />
              {running && <span className="running" />}
            </button>
          );
        })}
        <button
          type="button"
          className="dock-button dashed"
          aria-label="Novo jogo"
          title="Novo jogo"
          onClick={onAddGame}
        >
          <Icon name="plus" />
        </button>
      </div>
      {rest.update && (
        <button
          type="button"
          className="dock-button update"
          aria-label={`Atualização ${rest.update} disponível`}
          title={`Atualização ${rest.update} disponível`}
          onClick={rest.onShowUpdate}
        >
          <Icon name="download" />
          <span className="running" />
        </button>
      )}
      {item('settings', 'gear', 'Configurações')}
    </aside>
  );
}
