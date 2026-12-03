import { useState, type FormEvent } from 'react';
import type { Game } from '../../../shared/library';
import { SESSION_NAME_MAX, type ClearTarget, type SessionState } from '../../../shared/session';
import { errorMessage } from '../errors';
import { GameIcon } from './GameIcon';
import { Modal } from './Modal';

export function RenameDialog({ session, onClose }: { session: SessionState; onClose: () => void }) {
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

interface DeleteProps {
  session: SessionState;
  onConfirm: () => void;
  onClose: () => void;
}

export function DeleteDialog({ session, onConfirm, onClose }: DeleteProps) {
  return (
    <Modal title="Excluir sessão" onClose={onClose}>
      <p>
        Excluir <strong>{session.name}</strong>? O login e todos os dados salvos desta sessão serão
        apagados. Isso não pode ser desfeito.
      </p>
      <div className="actions">
        <button type="button" className="button ghost" autoFocus onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="button danger" onClick={onConfirm}>
          Excluir sessão
        </button>
      </div>
    </Modal>
  );
}

interface ClearProps {
  session: SessionState;
  onConfirm: (what: ClearTarget) => void;
  onClose: () => void;
}

export function ClearDialog({ session, onConfirm, onClose }: ClearProps) {
  return (
    <Modal title="Limpar dados da sessão" onClose={onClose}>
      <p>
        <strong>{session.name}</strong>: limpar o cache resolve a maioria dos problemas de página
        antiga ou quebrada e mantém o login. Apagar tudo sai da conta e não pode ser desfeito.
      </p>
      <div className="actions">
        <button type="button" className="button ghost" autoFocus onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="button" onClick={() => onConfirm('cache')}>
          Limpar o cache
        </button>
        <button type="button" className="button danger" onClick={() => onConfirm('all')}>
          Apagar tudo e sair da conta
        </button>
      </div>
    </Modal>
  );
}

interface PickProps {
  games: Game[];
  onPick: (game: Game) => void;
  onClose: () => void;
}

export function PickGameDialog({ games, onPick, onClose }: PickProps) {
  return (
    <Modal title="Escolher jogo" onClose={onClose}>
      {games.length === 0 && <p className="muted">Cadastre um jogo na Biblioteca primeiro.</p>}
      <ul className="pick-list">
        {games.map((game) => (
          <li key={game.id}>
            <button type="button" className="button" onClick={() => onPick(game)}>
              <GameIcon name={game.name} icon={game.icon} />
              <span>{game.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="actions">
        <button type="button" className="button ghost" onClick={onClose}>
          Cancelar
        </button>
      </div>
    </Modal>
  );
}
