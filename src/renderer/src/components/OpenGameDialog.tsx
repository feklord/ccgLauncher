import { useState, type FormEvent } from 'react';
import type { Game } from '../../../shared/library';
import { SESSION_NAME_MAX, type SessionState } from '../../../shared/session';
import { errorMessage } from '../errors';
import { statusLabel } from '../status';
import { Modal } from './Modal';

interface Props {
  game: Game;
  sessions: SessionState[];
  onOpened: (sessionId: string) => void;
  onClose: () => void;
}

export function OpenGameDialog({ game, sessions, onOpened, onClose }: Props) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function run(action: () => Promise<string | null>) {
    setBusy(true);
    setFailure(null);
    try {
      const id = await action();
      if (id) {
        onOpened(id);
        return;
      }
      setFailure('Não foi possível abrir a sessão.');
    } catch (error) {
      setFailure(errorMessage(error));
    }
    setBusy(false);
  }

  function create(event: FormEvent) {
    event.preventDefault();
    void run(() => window.ccg.sessions.create(game.id, name));
  }

  return (
    <Modal title={`Abrir ${game.name}`} onClose={onClose}>
      {sessions.length > 0 && (
        <ul className="pick-list">
          {sessions.map((session) => (
            <li key={session.id}>
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() =>
                  void run(async () =>
                    (await window.ccg.sessions.open(session.id)) ? session.id : null,
                  )
                }
              >
                <span>{session.name}</span>
                <span className="muted">{statusLabel(session.status)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={create}>
        <label>
          Nome da nova sessão (opcional)
          <input
            autoFocus
            value={name}
            maxLength={SESSION_NAME_MAX}
            placeholder="Conta principal"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {failure && (
          <p className="error" role="alert">
            {failure}
          </p>
        )}
        <div className="actions">
          <button type="button" className="button ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button primary" disabled={busy}>
            Nova sessão
          </button>
        </div>
      </form>
    </Modal>
  );
}
