import { useEffect, useState } from 'react';
import type { MemoryUsage } from '../../shared/session';

const EVERY_MS = 5000;

/** Memória das sessões, consultada de tempos em tempos enquanto a tela existe. */
export function useMemory(sessionCount: number): MemoryUsage | null {
  const [usage, setUsage] = useState<MemoryUsage | null>(null);

  useEffect(() => {
    let alive = true;
    const read = () => {
      window.ccg.sessions
        .memory()
        .then((next) => alive && setUsage(next))
        .catch((error: unknown) => console.error(error));
    };
    read();
    const timer = setInterval(read, EVERY_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [sessionCount]);

  return usage;
}
