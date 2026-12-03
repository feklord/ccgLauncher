import { useSyncExternalStore } from 'react';
import { cssVariable, paletteOf, type ThemeName } from '../../shared/theme';

const logos = import.meta.glob<string>('../../../resources/icons/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

let current: ThemeName = 'roxo';
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function applyTheme(theme: ThemeName): void {
  for (const [key, color] of Object.entries(paletteOf(theme))) {
    document.documentElement.style.setProperty(cssVariable(key), color);
  }
  current = theme;
  for (const listener of listeners) listener();
}

/** A vaquinha na cor escolhida. */
export function useLogo(): string | undefined {
  const theme = useSyncExternalStore(subscribe, () => current);
  return logos[`../../../resources/icons/${theme}.png`];
}
