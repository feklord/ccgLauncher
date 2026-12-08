import { useState } from 'react';
import type { SessionState } from '../../../shared/session';
import { IconButton } from './Icon';

interface Props {
  session: SessionState;
  onToggleSound: () => void;
  onVolume: (volume: number) => void;
  onReload: () => void;
}

/**
 * Silenciar e volume no próprio título da tela: um menu suspenso ficaria atrás da página do jogo.
 * Em telas estreitas o controle só aparece com o mouse sobre o alto-falante.
 */
export function VolumeControl({ session, onToggleSound, onVolume, onReload }: Props) {
  const [volume, setVolume] = useState(session.volume);
  const { name, muted } = session;
  return (
    <>
      {/* Antes do alto-falante: assim a barrinha não o cobre nem muda de lugar quando ele surge. */}
      {session.volumePending && (
        <button
          type="button"
          className="volume-apply"
          aria-label={`Recarregar para valer o volume de ${name}`}
          title="O volume passa a valer depois de recarregar"
          onClick={onReload}
        >
          aplicar
        </button>
      )}
      <span className="volume">
        <IconButton
          icon={muted ? 'muted' : 'sound'}
          label={muted ? `Ativar som de ${name}` : `Silenciar ${name}`}
          onClick={onToggleSound}
        />
        <span className="volume-slider">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={volume}
            className={muted ? 'off' : undefined}
            aria-label={`Volume de ${name}`}
            title={`Volume: ${volume}%`}
            onChange={(event) => {
              const next = Number(event.target.value);
              setVolume(next);
              onVolume(next);
            }}
            // Com o mouse, solta o foco: senão a barrinha continuaria aberta por cima dos botões.
            onPointerUp={(event) => event.currentTarget.blur()}
          />
        </span>
      </span>
    </>
  );
}
