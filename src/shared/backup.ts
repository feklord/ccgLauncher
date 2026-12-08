/**
 * Formato do backup: jogos, sessões (só nome e ajustes) e grupos. Nunca contém logins, cookies
 * ou qualquer dado de navegação. Código puro.
 */
import { cleanVolume } from './audio';
import { cleanGroupName, GROUPS_MAX, type SessionGroup } from './groups';
import { validateGameInput, type Game, type GameInput } from './library';
import { cleanSessionName, cleanZoom, type Session } from './session';

const APP = 'ccgLauncher';
const VERSION = 1;
const GAMES_MAX = 200;
const SESSIONS_MAX = 200;

export interface Backup {
  app: typeof APP;
  version: typeof VERSION;
  games: (Required<GameInput> & { ref: string })[];
  sessions: {
    ref: string;
    game: string;
    name: string;
    zoom: number;
    muted: boolean;
    volume: number;
  }[];
  groups: { name: string; sessions: string[] }[];
}

export function buildBackup(games: Game[], sessions: Session[], groups: SessionGroup[]): Backup {
  return {
    app: APP,
    version: VERSION,
    games: games.map(({ id, name, url, icon, notifications }) => ({
      ref: id,
      name,
      url,
      icon,
      notifications,
    })),
    sessions: sessions.map(({ id, gameId, name, zoom, muted, volume }) => ({
      ref: id,
      game: gameId,
      name,
      zoom,
      muted,
      volume,
    })),
    groups: groups.map((group) => ({ name: group.name, sessions: [...group.sessions] })),
  };
}

const record = (value: unknown): Record<string, unknown> =>
  (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;

/** Valida um arquivo vindo de fora. null: não é um backup utilizável, e nada deve ser importado. */
export function parseBackup(raw: unknown): Backup | null {
  const data = record(raw);
  const { games, sessions, groups } = data;
  if (data['app'] !== APP || data['version'] !== VERSION) return null;
  if (!Array.isArray(games) || !Array.isArray(sessions) || !Array.isArray(groups)) return null;
  if (games.length > GAMES_MAX || sessions.length > SESSIONS_MAX || groups.length > GROUPS_MAX) {
    return null;
  }

  const result: Backup = { app: APP, version: VERSION, games: [], sessions: [], groups: [] };
  for (const item of games) {
    const { ref } = record(item);
    const checked = validateGameInput(item);
    if (typeof ref !== 'string' || !checked.ok) return null;
    result.games.push({ ref, ...checked.value });
  }
  const gameRefs = new Set(result.games.map((game) => game.ref));
  for (const item of sessions) {
    const { ref, game, name, zoom, muted, volume } = record(item);
    const clean = cleanSessionName(name);
    if (typeof ref !== 'string' || typeof game !== 'string' || !gameRefs.has(game) || !clean) {
      return null;
    }
    result.sessions.push({
      ref,
      game,
      name: clean,
      zoom: cleanZoom(zoom),
      muted: muted === true,
      // Backups antigos não têm volume: fica em 100.
      volume: cleanVolume(volume),
    });
  }
  for (const item of groups) {
    const { name, sessions: members } = record(item);
    const clean = cleanGroupName(name);
    if (!clean || !Array.isArray(members)) return null;
    result.groups.push({ name: clean, sessions: members.filter((m) => typeof m === 'string') });
  }
  return result;
}
