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
