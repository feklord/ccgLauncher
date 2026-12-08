import type { Game } from '../../../shared/library';
import type { SessionState, ZoomStep } from '../../../shared/session';
import { statusLabel } from '../status';
import { GameArea } from './GameArea';
import { GameIcon } from './GameIcon';
import { IconButton } from './Icon';
import { VolumeControl } from './VolumeControl';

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
  /** -1 diminui, 1 aumenta, 0 volta ao padrão. */
  onZoom: (step: ZoomStep) => void;
  onReload: () => void;
  onMinimize: () => void;
  onToggleSound: () => void;
  onVolume: (volume: number) => void;
  onClear: () => void;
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
          <GameIcon name={game?.name ?? '?'} icon={game?.icon ?? null} />
          <strong>{name}</strong>
          <span className="muted">— {game?.name}</span>
        </button>
        <span className="muted panel-status" role={active ? 'status' : undefined}>
          {statusLabel(session.status)}
        </span>
        {isOpen && props.memoryMb !== undefined && (
          <span className="muted panel-status extra" title="Memória aproximada desta sessão">
            · {props.memoryMb} MB
          </span>
        )}
        <span className="spacer" />
        {isOpen && (
          <span className="zoom extra">
            <IconButton
              icon="minus"
              label={`Diminuir zoom de ${name}`}
              onClick={() => props.onZoom(-1)}
            />
            <button
              type="button"
              className="zoom-value"
              aria-label={`Zoom padrão de ${name}`}
              title="Voltar ao zoom padrão"
              onClick={() => props.onZoom(0)}
            >
              {Math.round(session.zoom * 100)}%
            </button>
            <IconButton
              icon="plus"
              label={`Aumentar zoom de ${name}`}
              onClick={() => props.onZoom(1)}
            />
          </span>
        )}
        {isOpen && (
          <IconButton icon="reload" label={`Recarregar ${name}`} onClick={props.onReload} />
        )}
        <VolumeControl
          session={session}
          onToggleSound={props.onToggleSound}
          onVolume={props.onVolume}
          onReload={props.onReload}
        />
        {isOpen && (
          <IconButton icon="minimize" label={`Minimizar ${name}`} onClick={props.onMinimize} />
        )}
        <IconButton
          icon={inGrid ? 'maximize' : 'grid'}
          label={inGrid ? `Ampliar ${name}` : 'Voltar à grade'}
          onClick={props.onToggleLayout}
        />
        <IconButton icon="rename" label={`Renomear ${name}`} onClick={props.onRename} />
        <IconButton icon="broom" label={`Limpar dados de ${name}`} onClick={props.onClear} />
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
