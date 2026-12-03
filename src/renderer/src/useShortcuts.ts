import { useEffect, useRef } from 'react';
import type { TabShortcut } from '../../shared/tabs';

/** Entrega os atalhos de aba sempre ao tratador mais recente. */
export function useShortcuts(handle: (shortcut: TabShortcut) => void): void {
  const latest = useRef(handle);
  useEffect(() => {
    latest.current = handle;
  });
  useEffect(() => window.ccg.sessions.onShortcut((shortcut) => latest.current(shortcut)), []);
}
