import { useState } from 'react';

/** Preferência simples de interface (sim/não), guardada no perfil do app. */
export function useFlag(key: string): [boolean, (value: boolean) => void] {
  const [value, setValue] = useState(() => localStorage.getItem(key) === '1');
  const save = (next: boolean) => {
    localStorage.setItem(key, next ? '1' : '0');
    setValue(next);
  };
  return [value, save];
}

/** Preferência de interface escolhida entre números fixos. */
export function useChoice(
  key: string,
  options: readonly number[],
  fallback: number,
): [number, (value: number) => void] {
  const [value, setValue] = useState(() => {
    const saved = Number(localStorage.getItem(key));
    return options.includes(saved) ? saved : fallback;
  });
  const save = (next: number) => {
    localStorage.setItem(key, String(next));
    setValue(next);
  };
  return [value, save];
}
