import { useEffect, useRef, useState } from 'react';
import type { Game } from '../../../shared/library';
import type { SessionState } from '../../../shared/session';
import { moveTab } from '../../../shared/tabs';
import { statusLabel } from '../status';
import { GameIcon } from './GameIcon';
import { Icon } from './Icon';

interface Props {
  sessions: SessionState[];
  gameOf: (session: SessionState) => Game | undefined;
  activeId: string | null;
  minimized: ReadonlySet<string>;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onReorder: (ids: string[]) => void;
}

/** Abas no estilo de navegador: clicar, fechar (× ou botão do meio) e arrastar para reordenar. */
export function SessionTabs(props: Props) {
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const ids = props.sessions.map((session) => session.id);
  const list = useRef<HTMLUListElement>(null);

  // Com muitas abas a faixa rola: a atual precisa estar sempre à vista.
  useEffect(() => {
    list.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [props.activeId, props.sessions.length]);

  const end = () => {
    setDragged(null);
    setOver(null);
  };

  return (
    <ul
      ref={list}
      className="tabs"
      aria-label="Lista de sessões"
      // A roda do mouse comum é vertical; aqui ela anda pelas abas.
      onWheel={(event) => (event.currentTarget.scrollLeft += event.deltaY)}
    >
      {props.sessions.map((session) => {
        const game = props.gameOf(session);
        const isOpen = session.status !== 'closed';
        return (
          <li
            key={session.id}
            className={over === session.id && dragged !== session.id ? 'drop-target' : undefined}
            draggable
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', session.name);
              setDragged(session.id);
            }}
            onDragOver={(event) => {
              // Só abas são aceitas: arquivos ou textos de fora não têm "dragged".
              if (!dragged) return;
              event.preventDefault();
              setOver(session.id);
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (dragged && dragged !== session.id) {
                props.onReorder(moveTab(ids, dragged, session.id));
              }
              end();
            }}
            onDragEnd={end}
          >
            <button
              type="button"
              className={[
                'tab',
                session.id === props.activeId ? 'active' : '',
                props.minimized.has(session.id) ? 'minimized' : '',
                isOpen ? 'closable' : 'off',
              ].join(' ')}
              aria-current={session.id === props.activeId}
              title={`${game?.name ?? ''} — ${statusLabel(session.status)}`}
              onClick={() => props.onSelect(session.id)}
              onAuxClick={(event) => {
                if (event.button === 1 && isOpen) props.onClose(session.id);
              }}
            >
              <GameIcon name={game?.name ?? '?'} icon={game?.icon ?? null} />
              <span>{session.name}</span>
              {session.muted && <Icon name="muted" />}
              <span className={`dot ${session.status}`} />
            </button>
            {isOpen && (
              <button
                type="button"
                className="tab-close"
                aria-label={`Fechar aba ${session.name}`}
                title="Fechar (o login continua salvo)"
                onClick={() => props.onClose(session.id)}
              >
                ×
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
