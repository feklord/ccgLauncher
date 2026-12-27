import type { ActivityEvent } from '../../../shared/activity';

const TEXT = {
  error: 'Caiu: o jogo não abriu',
  crashed: 'Caiu: a página travou',
  back: 'Voltou',
} as const;

function describe(event: ActivityEvent): string {
  if (event.kind !== 'back') return TEXT[event.kind];
  return `Voltou${event.auto ? ' sozinha' : ''} em ${event.seconds ?? 1} s`;
}

/** Hora se foi hoje; senão, dia e mês. */
function when(at: number): string {
  const date = new Date(at);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function History({ events }: { events: ActivityEvent[] }) {
  if (events.length === 0) return <p className="muted">Nenhuma queda registrada.</p>;
  return (
    <ul className="history">
      {events.map((event) => (
        <li key={`${event.at}-${event.kind}`} className={event.kind === 'back' ? 'back' : 'drop'}>
          <span>{describe(event)}</span>
          <time>{when(event.at)}</time>
        </li>
      ))}
    </ul>
  );
}
