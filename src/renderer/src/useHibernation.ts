import { useEffect, useRef } from 'react';
import { dueToHibernate } from '../../shared/hibernate';
import type { SessionState } from '../../shared/session';

const EVERY_MS = 30_000;

/** Fecha as sessões que ficaram minimizadas além do prazo escolhido nas configurações. */
export function useHibernation(minimized: ReadonlySet<string>, sessions: SessionState[]): void {
  const since = useRef(new Map<string, number>());
  const latest = useRef(sessions);

  useEffect(() => {
    latest.current = sessions;
  });

  // Marca quando cada sessão saiu da grade; quem volta perde a contagem.
  useEffect(() => {
    const marks = since.current;
    for (const id of [...marks.keys()]) if (!minimized.has(id)) marks.delete(id);
    for (const id of minimized) if (!marks.has(id)) marks.set(id, Date.now());
  }, [minimized]);

  useEffect(() => {
    async function check() {
      if (since.current.size === 0) return;
      const { settings } = await window.ccg.settings.get();
      for (const id of dueToHibernate(since.current, Date.now(), settings.hibernateMinutes)) {
        const session = latest.current.find((s) => s.id === id);
        if (session && session.status !== 'closed') await window.ccg.sessions.close(id);
      }
    }
    const timer = setInterval(
      () => void check().catch((error: unknown) => console.error(error)),
      EVERY_MS,
    );
    return () => clearInterval(timer);
  }, []);
}
