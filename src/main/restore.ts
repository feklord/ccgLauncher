import type { Backup } from '../shared/backup';
import { sameName } from '../shared/groups';
import type { LibraryStore } from './library-store';
import type { SessionStore } from './session-store';

export interface RestoreCount {
  games: number;
  sessions: number;
  groups: number;
}

/**
 * Junta o backup ao que já existe: nada é apagado nem sobrescrito. Jogos são reconhecidos pelo
 * endereço; sessões, pelo jogo e nome; grupos, pelo nome.
 */
export function restoreBackup(
  backup: Backup,
  library: LibraryStore,
  store: SessionStore,
): RestoreCount {
  const added: RestoreCount = { games: 0, sessions: 0, groups: 0 };
  const games = new Map<string, string>();
  for (const { ref, ...input } of backup.games) {
    let found = library.list().find((game) => game.url === input.url);
    if (!found) {
      const saved = library.add(input);
      if (!saved.ok) continue;
      found = saved.game;
      added.games++;
    }
    games.set(ref, found.id);
  }

  const sessions = new Map<string, string>();
  const claimed = new Set<string>();
  for (const item of backup.sessions) {
    const gameId = games.get(item.game);
    if (!gameId) continue;
    let found = store
      .list()
      .find((s) => s.gameId === gameId && !claimed.has(s.id) && sameName(s.name, item.name));
    if (!found) {
      found = store.create(gameId, item.name);
      store.setZoom(found.id, item.zoom);
      store.setMuted(found.id, item.muted);
      store.setVolume(found.id, item.volume);
      added.sessions++;
    }
    claimed.add(found.id);
    sessions.set(item.ref, found.id);
  }

  for (const group of backup.groups) {
    if (store.groups().some((g) => sameName(g.name, group.name))) continue;
    const members = group.sessions.flatMap((ref) => sessions.get(ref) ?? []);
    const before = store.groups().length;
    store.saveGroup(group.name, members);
    if (store.groups().length > before) added.groups++;
  }
  return added;
}
