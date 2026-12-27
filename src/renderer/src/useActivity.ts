import { useEffect, useState } from 'react';
import type { SessionActivity } from '../../shared/activity';
import type { SessionState } from '../../shared/session';

const EVERY_MS = 5000;

/** Tempo ligado, quedas e histórico. Relê quando alguma sessão muda de estado. */
export function useActivity(sessions: SessionState[]): Record<string, SessionActivity> {
  const [activity, setActivity] = useState<Record<string, SessionActivity>>({});
  const statuses = sessions.map((s) => s.status).join();

  useEffect(() => {
    let alive = true;
    const read = () => {
      window.ccg.sessions
        .activity()
        .then((next) => alive && setActivity(next))
        .catch((error: unknown) => console.error(error));
    };
    read();
    const timer = setInterval(read, EVERY_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [statuses]);

  return activity;
}
