import type { Game } from '../../../shared/library';
import type { SessionState } from '../../../shared/session';
import { statusLabel } from '../status';
import { GameArea } from './GameArea';
import { IconButton } from './Icon';

interface Props {
  session: SessionState;
  game: Game | undefined;
  active: boolean;
  memoryMb: number | undefined;
  inGrid: boolean;
  /** Há um diálogo aberto: a página do jogo precisa sair da frente. */
  covered: boolean;
  onSelect: () => void;
  onToggleLayout: () => void;
  onReload: () => void;
  onOpen: () => void;
  onClose: () => void;
  onRename: () => void;
  onDelete: () => void;
}

export function SessionPanel(props: Props) {
  const { session, game, active, inGrid, covered } = props;
  const isOpen = session.status !== 'closed';
  const showGame = (session.status === 'ready' || session.status === 'loading') && !covered;
  const name = session.name;

  return (
    <article className={active ? 'panel active' : 'panel'} aria-label={name}>
      <header className="panel-header">
        <button type="button" className="panel-title" onClick={props.onSelect}>
          <span className={`dot ${session.status}`} />
          <strong>{name}</strong>
          <span className="muted">— {game?.name}</span>
        </button>
        <span className="muted panel-status" role={active ? 'status' : undefined}>
          {statusLabel(session.status)}
        </span>
        {isOpen && props.memoryMb !== undefined && (
          <span className="muted panel-status" title="Memória aproximada desta sessão">
            · {props.memoryMb} MB
          </span>
        )}
        <span className="spacer" />
        {isOpen && (
          <IconButton icon="reload" label={`Recarregar ${name}`} onClick={props.onReload} />
        )}
        <IconButton
          icon={inGrid ? 'maximize' : 'grid'}
          label={inGrid ? `Ampliar ${name}` : 'Voltar à grade'}
          onClick={props.onToggleLayout}
        />
        <IconButton icon="rename" label={`Renomear ${name}`} onClick={props.onRename} />
        {isOpen && <IconButton icon="power" label={`Fechar ${name}`} onClick={props.onClose} />}
        <IconButton icon="trash" label={`Excluir ${name}`} danger onClick={props.onDelete} />
      </header>

      {showGame ? (
        <GameArea sessionId={session.id} fit={inGrid} />
      ) : (
        <div className="game-area placeholder">
          {session.status === 'closed' && (
            <>
              <p>Sessão fechada. O login continua salvo.</p>
              <button type="button" className="button primary" onClick={props.onOpen}>
                Abrir sessão
              </button>
            </>
          )}
          {(session.status === 'error' || session.status === 'crashed') && (
            <>
              <p className="error" role="alert">
                {session.error}
              </p>
              <button type="button" className="button primary" onClick={props.onReload}>
                Tentar novamente
              </button>
            </>
          )}
        </div>
      )}
    </article>
  );
}
