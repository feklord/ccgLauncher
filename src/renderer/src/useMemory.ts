import { useEffect, useState } from 'react';
import type { MemoryUsage } from '../../shared/session';

const EVERY_MS = 5000;
/** Amostras guardadas por sessão: dois minutos. */
const SAMPLES = 24;

export interface Sample {
  mb: number;
  cpu: number;
}

export type MemoryState = MemoryUsage & { history: Record<string, Sample[]> };

/** Consumo das sessões, consultado de tempos em tempos enquanto a tela existe. */
export function useMemory(sessionCount: number): MemoryState | null {
  const [usage, setUsage] = useState<MemoryState | null>(null);

  useEffect(() => {
    let alive = true;
    const read = () => {
      window.ccg.sessions
        .memory()
        .then((next) => {
          if (!alive) return;
          setUsage((before) => {
            const history: Record<string, Sample[]> = {};
            for (const [id, mb] of Object.entries(next.sessions)) {
              const sample = { mb, cpu: next.cpu[id] ?? 0 };
              history[id] = [...(before?.history[id] ?? []), sample].slice(-SAMPLES);
            }
            return { ...next, history };
          });
        })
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
