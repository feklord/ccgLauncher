import { useEffect, useState } from 'react';
import type { SessionState } from '../../../shared/session';

const SHOWN_MS = 10_000;

/**
 * Aviso de que uma sessão caiu e voltou sozinha. Fica na barra lateral porque as páginas dos jogos
 * cobrem qualquer coisa desenhada por cima delas.
 */
export function RecoveredNotice({
  sessions,
  onSelect,
}: {
  sessions: SessionState[];
  onSelect: (id: string) => void;
}) {
  const [event, setEvent] = useState<{ id: string; seconds: number } | null>(null);

  useEffect(() => window.ccg.sessions.onRecovered(setEvent), []);

  useEffect(() => {
    if (!event) return;
    const timer = setTimeout(() => setEvent(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [event]);

  const session = sessions.find((s) => s.id === event?.id);
  return (
    <div aria-live="polite" className="recovered-slot">
      {event && session && (
        <button type="button" className="recovered" onClick={() => onSelect(session.id)}>
          <strong>{session.name} voltou sozinha</strong>
          <span>Ficou {event.seconds} s fora. Nada para você fazer.</span>
        </button>
      )}
    </div>
  );
}
