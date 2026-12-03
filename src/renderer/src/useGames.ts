import { useEffect, useState } from 'react';
import type { Game } from '../../shared/library';
import { errorMessage } from './errors';

type Status = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

export type Library = ReturnType<typeof useGames>;

export function useGames() {
  const [load, setLoad] = useState<Status>({ status: 'loading' });
  const [games, setGames] = useState<Game[]>([]);
  const [warning, setWarning] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const unsubscribe = window.ccg.library.onChanged(setGames);
    window.ccg.library
      .list()
      .then((snapshot) => {
        if (!alive) return;
        setGames(snapshot.games);
        setWarning(snapshot.warning);
        setLoad({ status: 'ready' });
      })
      .catch((error: unknown) => {
        if (alive) setLoad({ status: 'error', message: errorMessage(error) });
      });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  return { load, games, setGames, warning };
}
