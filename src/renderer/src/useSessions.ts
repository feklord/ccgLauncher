import { useEffect, useRef, useState } from 'react';
import type { SessionState } from '../../shared/session';
import { errorMessage } from './errors';

export interface Sessions {
  sessions: SessionState[];
  warning: string | null;
  error: string | null;
}

/** Lista de sessões, atualizada pelos avisos do processo principal. */
export function useSessions(onShow: (sessionId: string) => void): Sessions {
  // Guardado em ref: a inscrição abaixo roda só uma vez.
  const show = useRef(onShow);
  const [state, setState] = useState<Sessions>({
    sessions: [],
    warning: null,
    error: null,
  });

  useEffect(() => {
    let alive = true;
    let changed = false;
    const unsubscribe = window.ccg.sessions.onChanged((sessions) => {
      changed = true;
      setState((s) => ({ ...s, sessions }));
    });
    const unreveal = window.ccg.sessions.onReveal((id) => show.current(id));
    window.ccg.sessions
      .list()
      .then((snapshot) => {
        if (!alive) return;
        if (snapshot.restoredId) show.current(snapshot.restoredId);
        setState((s) => ({
          ...s,
          // Um aviso que chegou antes da resposta é mais novo que ela.
          sessions: changed ? s.sessions : snapshot.sessions,
          warning: snapshot.warning,
        }));
      })
      .catch((error: unknown) => {
        if (alive) setState((s) => ({ ...s, error: errorMessage(error) }));
      });
    return () => {
      alive = false;
      unsubscribe();
      unreveal();
    };
  }, []);

  return state;
}

/** A sessão em destaque: a escolhida, ou na falta dela a primeira aberta. */
export function activeOf(
  sessions: SessionState[],
  activeId: string | null,
  minimized: ReadonlySet<string>,
): SessionState | null {
  const visible = sessions.filter((s) => !minimized.has(s.id));
  return (
    visible.find((s) => s.id === activeId) ??
    visible.find((s) => s.status !== 'closed') ??
    visible[0] ??
    null
  );
}
