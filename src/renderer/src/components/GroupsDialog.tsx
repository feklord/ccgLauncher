import { useEffect, useState, type FormEvent } from 'react';
import type { Game } from '../../../shared/library';
import { GROUP_NAME_MAX, type SessionGroup } from '../../../shared/groups';
import type { SessionState } from '../../../shared/session';
import { errorMessage } from '../errors';
import { Modal } from './Modal';

interface Props {
  sessions: SessionState[];
  games: Game[];
  /** Marcadas ao abrir o diálogo: as que estão rodando e visíveis. */
  initial: string[];
  onOpen: (group: SessionGroup) => void;
  onClose: () => void;
}

export function GroupsDialog({ sessions, games, initial, onOpen, onClose }: Props) {
  const [groups, setGroups] = useState<SessionGroup[]>([]);
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState(() => new Set(initial));
  const [failure, setFailure] = useState<string | null>(null);

  async function run(action: () => Promise<SessionGroup[]>): Promise<boolean> {
    setFailure(null);
    try {
      setGroups(await action());
      return true;
    } catch (error) {
      console.error(errorMessage(error));
      setFailure('A operação não pôde ser concluída.');
      return false;
    }
  }

  useEffect(() => {
    let alive = true;
    window.ccg.sessions
      .groups()
      .then((list) => alive && setGroups(list))
      .catch((error: unknown) => alive && setFailure(errorMessage(error)));
    return () => {
      alive = false;
    };
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    const members = sessions.filter((s) => chosen.has(s.id)).map((s) => s.id);
    if (await run(() => window.ccg.sessions.saveGroup(name, members))) setName('');
  }

  const toggle = (id: string) =>
    setChosen((set) => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <Modal title="Grupos de sessões" onClose={onClose}>
      {groups.length === 0 ? (
        <p className="muted">Um grupo abre várias sessões com um clique e deixa só elas na tela.</p>
      ) : (
        <ul className="group-list">
          {groups.map((group) => (
            <li key={group.id}>
              <button
                type="button"
                className="button primary"
                aria-label={`Abrir grupo ${group.name}`}
                onClick={() => onOpen(group)}
              >
                {group.name}
              </button>
              <span className="muted">{group.sessions.length} sessão(ões)</span>
              <span className="spacer" />
              <button
                type="button"
                className="button ghost danger"
                aria-label={`Excluir grupo ${group.name}`}
                onClick={() => void run(() => window.ccg.sessions.deleteGroup(group.id))}
              >
                Excluir
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(event) => void save(event)}>
        <fieldset className="group-members">
          <legend>Novo grupo</legend>
          {sessions.map((session) => (
            <label key={session.id}>
              <input
                type="checkbox"
                checked={chosen.has(session.id)}
                onChange={() => toggle(session.id)}
              />
              <span>
                {session.name}{' '}
                <small className="muted">{games.find((g) => g.id === session.gameId)?.name}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <label>
          Nome do grupo
          <input
            value={name}
            maxLength={GROUP_NAME_MAX}
            placeholder="Farm da noite"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <p className="muted">Salvar com um nome que já existe substitui aquele grupo.</p>
        {failure && (
          <p className="error" role="alert">
            {failure}
          </p>
        )}
        <div className="actions">
          <button type="button" className="button ghost" onClick={onClose}>
            Fechar
          </button>
          <button type="submit" className="button" disabled={!name.trim() || chosen.size === 0}>
            Salvar grupo
          </button>
        </div>
      </form>
    </Modal>
  );
}
