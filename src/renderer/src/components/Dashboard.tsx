import { useEffect, useState } from 'react';
import { formatDuration, type SessionActivity } from '../../../shared/activity';
import type { Game } from '../../../shared/library';
import type { SessionState } from '../../../shared/session';
import { statusLabel } from '../status';
import type { MemoryState } from '../useMemory';
import { GameIcon } from './GameIcon';

interface Props {
  sessions: SessionState[];
  games: Game[];
  memory: MemoryState | null;
  activity: Record<string, SessionActivity>;
  onView: (id: string) => void;
  onPower: (ids: string[], on: boolean) => void;
}

const EVERY_MS = 10_000;

/** Miniaturas das sessões abertas, atualizadas enquanto o Painel está na tela. */
function useThumbnails(ids: string): Record<string, string> {
  const [images, setImages] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    const read = () => {
      for (const id of ids.split(',').filter(Boolean)) {
        window.ccg.sessions
          .thumbnail(id)
          .then((image) => alive && image && setImages((all) => ({ ...all, [id]: image })))
          .catch((error: unknown) => console.error(error));
      }
    };
    read();
    const timer = setInterval(read, EVERY_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [ids]);
  return images;
}

/** Visão geral: os totais e um cartão por conta, agrupados por jogo. */
export function Dashboard({ sessions, games, memory, activity, onView, onPower }: Props) {
  const open = sessions.filter((s) => s.status !== 'closed');
  const images = useThumbnails(open.map((s) => s.id).join());
  const broken = sessions.filter((s) => s.status === 'error' || s.status === 'crashed').length;
  const total = (pick: (a: SessionActivity) => number) =>
    sessions.reduce((sum, s) => sum + (activity[s.id] ? pick(activity[s.id]!) : 0), 0);

  const tile = (label: string, value: string, warn = false) => (
    <div className={warn ? 'tile warn' : 'tile'}>
      <b>{value}</b>
      <span className="muted">{label}</span>
    </div>
  );

  return (
    <div className="dashboard">
      <div className="tiles">
        {tile('contas ligadas', `${open.length}/${sessions.length}`)}
        {tile('precisam de atenção', String(broken), broken > 0)}
        {tile('de contas ligadas hoje', formatDuration(total((a) => a.uptimeMs)))}
        {tile('quedas hoje', String(total((a) => a.drops)), total((a) => a.drops) > 0)}
        {tile(
          memory ? `memória · ${memory.totalCpu.toLocaleString('pt-BR')}% CPU` : 'memória',
          memory ? `${memory.totalMb} MB` : '—',
        )}
      </div>
      {games.map((game) => {
        const own = sessions.filter((s) => s.gameId === game.id);
        if (own.length === 0) return null;
        const running = own.filter((s) => s.status !== 'closed');
        const off = own.filter((s) => s.status === 'closed');
        return (
          <section key={game.id} aria-label={`Painel de ${game.name}`}>
            <header className="dashboard-game">
              <GameIcon name={game.name} icon={game.icon} />
              <strong>{game.name}</strong>
              <span className="muted">
                {running.length}/{own.length} ligadas
              </span>
              <span className="spacer" />
              {off.length > 0 && (
                <button
                  type="button"
                  className="button"
                  onClick={() =>
                    onPower(
                      off.map((s) => s.id),
                      true,
                    )
                  }
                >
                  Ligar todas
                </button>
              )}
              {running.length > 0 && (
                <button
                  type="button"
                  className="button"
                  onClick={() =>
                    onPower(
                      running.map((s) => s.id),
                      false,
                    )
                  }
                >
                  Desligar todas
                </button>
              )}
            </header>
            <ul className="cards">
              {own.map((session) => {
                const isOpen = session.status !== 'closed';
                const mine = activity[session.id];
                const image = isOpen ? images[session.id] : undefined;
                return (
                  <li key={session.id} className="card">
                    <div className="card-shot">
                      {image ? (
                        <img src={image} alt="" />
                      ) : (
                        <GameIcon name={game.name} icon={game.icon} />
                      )}
                      <span className="card-state">
                        <span className={`dot ${session.status}`} /> {statusLabel(session.status)}
                      </span>
                    </div>
                    <strong>{session.name}</strong>
                    <span className="muted">
                      {formatDuration(mine?.uptimeMs ?? 0)} hoje
                      {isOpen &&
                        memory?.sessions[session.id] !== undefined &&
                        ` · ${memory.sessions[session.id]} MB`}
                      {isOpen &&
                        memory?.cpu[session.id] !== undefined &&
                        ` · ${memory.cpu[session.id]!.toLocaleString('pt-BR')}% CPU`}
                    </span>
                    {mine && mine.drops > 0 && (
                      <span className="warning">{mine.drops} queda(s) hoje</span>
                    )}
                    <button
                      type="button"
                      className="button"
                      aria-label={`Ver ${session.name}`}
                      onClick={() => onView(session.id)}
                    >
                      Ver
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
