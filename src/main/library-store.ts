import { randomUUID } from 'node:crypto';
import { isValidIcon, validateGameInput, type Game, type Validation } from '../shared/library';
import { readJsonSafe, writeJsonAtomic } from './json-file';

const FILE_VERSION = 1;

export type SaveResult =
  { ok: true; game: Game } | Extract<Validation, { ok: false }> | { ok: false; notFound: true };

/** Biblioteca de jogos persistida num arquivo JSON. Não depende do Electron. */
export class LibraryStore {
  private games: Game[] = [];
  /** Preenchido se o arquivo existente não pôde ser lido e foi preservado à parte. */
  readonly warning: string | null;

  constructor(private readonly path: string) {
    const loaded = readJsonSafe(path, 'biblioteca', parseLibrary);
    this.games = loaded.data ?? [];
    this.warning = loaded.warning;
  }

  list(): Game[] {
    return this.games.map((game) => ({ ...game }));
  }

  add(input: unknown): SaveResult {
    const result = validateGameInput(input);
    if (!result.ok) return result;
    const now = new Date().toISOString();
    const game: Game = { id: randomUUID(), ...result.value, createdAt: now, updatedAt: now };
    this.commit([...this.games, game]);
    return { ok: true, game: { ...game } };
  }

  update(id: unknown, input: unknown): SaveResult {
    const current = this.games.find((game) => game.id === id);
    if (!current) return { ok: false, notFound: true };
    const result = validateGameInput(input);
    if (!result.ok) return result;
    const game: Game = { ...current, ...result.value, updatedAt: new Date().toISOString() };
    this.commit(this.games.map((g) => (g.id === game.id ? game : g)));
    return { ok: true, game: { ...game } };
  }

  /** Ícone obtido do site: nunca substitui um que o jogo já tenha. */
  setIconIfMissing(id: string, icon: string): boolean {
    const current = this.games.find((game) => game.id === id);
    if (!current || current.icon || !isValidIcon(icon)) return false;
    this.commit(this.games.map((g) => (g.id === id ? { ...g, icon } : g)));
    return true;
  }

  /** false se o jogo não existia. */
  remove(id: unknown): boolean {
    const next = this.games.filter((game) => game.id !== id);
    if (next.length === this.games.length) return false;
    this.commit(next);
    return true;
  }

  /** Só atualiza a memória depois que o disco confirmou a gravação. */
  private commit(next: Game[]): void {
    writeJsonAtomic(this.path, { version: FILE_VERSION, games: next });
    this.games = next;
  }
}

function parseLibrary(raw: unknown): Game[] {
  const data = raw as { version?: unknown; games?: unknown };
  if (data.version !== FILE_VERSION || !Array.isArray(data.games)) {
    throw new Error('Formato de biblioteca desconhecido');
  }
  return data.games.map((raw: unknown): Game => {
    const entry = raw as Partial<Game>;
    const result = validateGameInput(raw);
    if (!result.ok || typeof entry.id !== 'string' || !entry.id) {
      throw new Error('Jogo inválido na biblioteca');
    }
    return {
      id: entry.id,
      ...result.value,
      createdAt: String(entry.createdAt ?? ''),
      updatedAt: String(entry.updatedAt ?? ''),
    };
  });
}
