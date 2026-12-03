import { useEffect, useState } from 'react';
import type { UpdateState } from '../../shared/update';

/** Situação da atualização do app; null enquanto carrega. */
export function useUpdates(): UpdateState | null {
  const [state, setState] = useState<UpdateState | null>(null);

  useEffect(() => {
    let alive = true;
    const unsubscribe = window.ccg.updates.onChanged((next) => alive && setState(next));
    window.ccg.updates
      .get()
      .then((first) => alive && setState((current) => current ?? first))
      .catch((error: unknown) => console.error(error));
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  return state;
}
