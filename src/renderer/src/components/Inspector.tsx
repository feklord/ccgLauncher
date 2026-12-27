import { formatDuration, type SessionActivity } from '../../../shared/activity';
import type { Game } from '../../../shared/library';
import type { SessionState } from '../../../shared/session';
import { statusLabel } from '../status';
import type { Sample } from '../useMemory';
import { GameIcon } from './GameIcon';
import { History } from './History';
import { Icon, type IconName } from './Icon';

interface Props {
  session: SessionState;
  game: Game | undefined;
  activity: SessionActivity | undefined;
  samples: Sample[];
  onReload: () => void;
  onToggleSound: () => void;
  onFocus: () => void;
  onPower: () => void;
}

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <svg className="spark" viewBox="0 0 100 24" aria-hidden />;
  const max = Math.max(...values) || 1;
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 100},${22 - (v / max) * 20}`)
    .join(' ');
  return (
    <svg className="spark" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden>
      <polyline points={points} />
    </svg>
  );
}

/** Painel à direita com a conta escolhida: ações, consumo e histórico. */
export function Inspector(props: Props) {
  const { session, game, activity, samples } = props;
  const isOpen = session.status !== 'closed';
  const last = isOpen ? samples.at(-1) : undefined;
  const action = (icon: IconName, label: string, run: () => void) => (
    <button type="button" onClick={run}>
      <Icon name={icon} />
      <span>{label}</span>
    </button>
  );

  return (
    <aside className="inspector" aria-label="Detalhes da conta">
      <header>
        <GameIcon name={game?.name ?? '?'} icon={game?.icon ?? null} />
        <div>
          <b>{session.name}</b>
          <span className="muted">
            <span className={`dot ${session.status}`} /> {statusLabel(session.status)}
          </span>
        </div>
      </header>
      <p className="muted">
        {game?.name} · {formatDuration(activity?.uptimeMs ?? 0)} hoje
        {activity && activity.drops > 0 && ` · ${activity.drops} queda(s)`}
      </p>
      <div className="inspector-actions">
        {isOpen && action('reload', 'Recarregar', props.onReload)}
        {action(
          session.muted ? 'muted' : 'sound',
          session.muted ? 'Sem som' : 'Som',
          props.onToggleSound,
        )}
        {action('single', 'Focar', props.onFocus)}
        {action('power', isOpen ? 'Desligar' : 'Ligar', props.onPower)}
      </div>
      <h2>Consumo</h2>
      <div className="meters">
        <div>
          <span className="muted">Memória</span>
          <b>{last ? `${last.mb} MB` : '—'}</b>
          <Spark values={isOpen ? samples.map((s) => s.mb) : []} />
        </div>
        <div>
          <span className="muted">CPU</span>
          <b>{last ? `${last.cpu.toLocaleString('pt-BR')}%` : '—'}</b>
          <Spark values={isOpen ? samples.map((s) => s.cpu) : []} />
        </div>
      </div>
      <h2>Histórico desta conta</h2>
      <History events={activity?.events ?? []} />
    </aside>
  );
}
