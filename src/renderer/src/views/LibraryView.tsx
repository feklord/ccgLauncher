import { useState } from 'react';
import type { Game } from '../../../shared/library';
import type { SessionState } from '../../../shared/session';
import { GameForm } from '../components/GameForm';
import { GameIcon } from '../components/GameIcon';
import { Guide } from '../components/Guide';
import { Modal } from '../components/Modal';
import { OpenGameDialog } from '../components/OpenGameDialog';
import { errorMessage } from '../errors';
import type { Library } from '../useGames';

type Dialog =
  | { type: 'form'; game: Game | null }
  | { type: 'remove'; game: Game }
  | { type: 'open'; game: Game }
  | null;

const SUGGESTED = { name: 'PokeIdle', url: 'https://pokeidle.io/app', icon: null };

interface Props {
  library: Library;
  /** A barra lateral pediu o formulário de novo jogo. */
  adding: boolean;
  onAddingDone: () => void;
  sessions: SessionState[];
  onSessionOpened: (sessionId: string) => void;
  onSettings: (section: 'appearance' | 'backup') => void;
}

export function LibraryView(props: Props) {
  const { sessions, onSessionOpened } = props;
  const { load, games, setGames, warning } = props.library;
  const [ownDialog, setDialog] = useState<Dialog>(null);
  const dialog: Dialog = ownDialog ?? (props.adding ? { type: 'form', game: null } : null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const sessionsOf = (game: Game) => sessions.filter((s) => s.gameId === game.id);

  function closeDialog() {
    setDialog(null);
    setRemoveError(null);
    props.onAddingDone();
  }

  async function addSuggested() {
    const response = await window.ccg.library.add(SUGGESTED);
    if (response.ok) setGames(response.games);
  }

  async function remove(game: Game) {
    try {
      setGames(await window.ccg.library.remove(game.id));
      closeDialog();
    } catch (error) {
      console.error(errorMessage(error));
      setRemoveError('Não foi possível remover o jogo.');
    }
  }

  const addButton = (
    <button
      type="button"
      className="button primary"
      onClick={() => setDialog({ type: 'form', game: null })}
    >
      Adicionar jogo
    </button>
  );

  return (
    <section>
      <header className="view-header">
        <h1>Biblioteca</h1>
        {load.status === 'ready' && games.length > 0 && addButton}
      </header>

      {warning && (
        <p className="warning" role="alert">
          {warning}
        </p>
      )}
      {load.status === 'loading' && <p className="muted">Carregando…</p>}
      {load.status === 'error' && (
        <p className="error" role="alert">
          Erro ao carregar a biblioteca: {load.message}
        </p>
      )}

      {load.status === 'ready' && sessions.length === 0 && (
        <Guide
          hasGames={games.length > 0}
          onAppearance={() => props.onSettings('appearance')}
          onRestore={() => props.onSettings('backup')}
        />
      )}
      {load.status === 'ready' && games.length === 0 && (
        <div className="empty-state">
          <p>Nenhum jogo cadastrado ainda.</p>
          <p className="muted">Cadastre um jogo pelo nome e endereço.</p>
          <div className="actions center">
            {addButton}
            <button type="button" className="button" onClick={() => void addSuggested()}>
              Adicionar PokeIdle
            </button>
          </div>
        </div>
      )}

      {games.length > 0 && (
        <ul className="game-grid">
          {games.map((game) => (
            <li key={game.id} className="game-card">
              <GameIcon name={game.name} icon={game.icon} />
              <div className="game-text">
                <strong>{game.name}</strong>
                <span className="muted" title={game.url}>
                  {game.url}
                </span>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="button primary"
                  aria-label={`Abrir ${game.name}`}
                  onClick={() => setDialog({ type: 'open', game })}
                >
                  Abrir
                </button>
                <span className="spacer" />
                <button
                  type="button"
                  className="button ghost"
                  aria-label={`Editar ${game.name}`}
                  onClick={() => setDialog({ type: 'form', game })}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="button ghost danger"
                  aria-label={`Remover ${game.name}`}
                  onClick={() => setDialog({ type: 'remove', game })}
                >
                  Remover
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {dialog?.type === 'form' && (
        <GameForm
          game={dialog.game}
          onClose={closeDialog}
          onSaved={(next) => {
            setGames(next);
            closeDialog();
          }}
        />
      )}
      {dialog?.type === 'open' && (
        <OpenGameDialog
          game={dialog.game}
          sessions={sessionsOf(dialog.game)}
          onClose={closeDialog}
          onOpened={(id) => {
            closeDialog();
            onSessionOpened(id);
          }}
        />
      )}
      {dialog?.type === 'remove' && (
        <Modal title="Remover jogo" onClose={closeDialog}>
          <p>
            Remover <strong>{dialog.game.name}</strong> da biblioteca?
          </p>
          {sessionsOf(dialog.game).length > 0 && (
            <p className="warning">
              {sessionsOf(dialog.game).length} sessão(ões) deste jogo também serão excluídas, com os
              logins salvos.
            </p>
          )}
          {removeError && <p className="error">{removeError}</p>}
          <div className="actions">
            <button type="button" className="button ghost" autoFocus onClick={closeDialog}>
              Cancelar
            </button>
            <button
              type="button"
              className="button danger"
              onClick={() => void remove(dialog.game)}
            >
              Remover
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
