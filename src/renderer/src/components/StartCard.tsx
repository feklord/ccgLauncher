import type { Game } from '../../../shared/library';
import { GameIcon } from './GameIcon';

interface Props {
  games: Game[];
  onPick: (game: Game) => void;
  onAddGame: () => void;
}

/** Tela de sessões vazia: escolher um jogo para começar. */
export function StartCard({ games, onPick, onAddGame }: Props) {
  return (
    <div className="start-card">
      <h2>Nenhuma sessão ainda</h2>
      <p className="muted">Escolha um jogo para criar a primeira.</p>
      <ul className="pick-list">
        {games.map((game) => (
          <li key={game.id}>
            <button
              type="button"
              className="button"
              aria-label={`Começar ${game.name}`}
              onClick={() => onPick(game)}
            >
              <GameIcon name={game.name} icon={game.icon} />
              <span>{game.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="button primary" onClick={onAddGame}>
        Cadastrar um jogo
      </button>
    </div>
  );
}
