import { randomUUID } from 'node:crypto';
import { cleanVolume, VOLUME_MAX } from '../shared/audio';
import { cleanGroupName, GROUPS_MAX, sameName, type SessionGroup } from '../shared/groups';
import { cleanSessionName, cleanZoom, isSessionId, type Session } from '../shared/session';
import { readJsonSafe, writeJsonAtomic } from './json-file';

const FILE_VERSION = 1;

interface SessionsFile {
  sessions: Session[];
  /** Sessões excluídas cujas pastas ainda precisam ser apagadas do disco. */
  pendingDelete: string[];
  /** Sessões que estavam abertas (o usuário não clicou em Fechar). */
  open: string[];
  /** Última sessão mostrada na tela. */
  lastActive: string | null;
  groups: SessionGroup[];
}

/** Metadados das sessões. Não depende do Electron. */
export class SessionStore {
  private data: SessionsFile;
  readonly warning: string | null;

  constructor(private readonly path: string) {
    const loaded = readJsonSafe(path, 'sessões', parseSessions);
    this.data = loaded.data ?? {
      sessions: [],
      pendingDelete: [],
      open: [],
      lastActive: null,
      groups: [],
    };
    this.warning = loaded.warning;
  }

  list(): Session[] {
    return this.data.sessions.map((session) => ({ ...session }));
  }

  get(id: unknown): Session | null {
    const found = this.data.sessions.find((session) => session.id === id);
    return found ? { ...found } : null;
  }

  create(gameId: string, name: unknown): Session {
    const used = new Set(this.data.sessions.filter((s) => s.gameId === gameId).map((s) => s.name));
    let n = 1;
    while (used.has(`Sessão ${n}`)) n++;
    const session: Session = {
      id: randomUUID(),
      gameId,
      name: cleanSessionName(name) ?? `Sessão ${n}`,
      createdAt: new Date().toISOString(),
      zoom: 1,
      muted: false,
      volume: VOLUME_MAX,
    };
    this.commit({ ...this.data, sessions: [...this.data.sessions, session] });
    return { ...session };
  }

  /** false se a sessão não existe ou o nome é vazio. */
  rename(id: unknown, name: unknown): boolean {
    const clean = cleanSessionName(name);
    if (!clean || !this.get(id)) return false;
    this.commit({
      ...this.data,
      sessions: this.data.sessions.map((s) => (s.id === id ? { ...s, name: clean } : s)),
    });
    return true;
  }

  setZoom(id: string, zoom: number): void {
    if (!this.get(id)) return;
    this.commit({
      ...this.data,
      sessions: this.data.sessions.map((s) => (s.id === id ? { ...s, zoom: cleanZoom(zoom) } : s)),
    });
  }

  setMuted(id: string, muted: boolean): void {
    if (!this.get(id)) return;
    this.commit({
      ...this.data,
      sessions: this.data.sessions.map((s) => (s.id === id ? { ...s, muted } : s)),
    });
  }

  setVolume(id: string, volume: number): void {
    if (!this.get(id)) return;
    this.commit({
      ...this.data,
      sessions: this.data.sessions.map((s) =>
        s.id === id ? { ...s, volume: cleanVolume(volume) } : s,
      ),
    });
  }

  /** Nova ordem das abas. Precisa conter exatamente as sessões existentes. */
  reorder(ids: unknown): boolean {
    if (!Array.isArray(ids) || ids.length !== this.data.sessions.length) return false;
    const byId = new Map(this.data.sessions.map((s) => [s.id, s]));
    const sessions: Session[] = [];
    for (const id of ids) {
      const found = byId.get(id as string);
      if (!found) return false;
      byId.delete(found.id);
      sessions.push(found);
    }
    this.commit({ ...this.data, sessions });
    return true;
  }

  remove(id: string): boolean {
    if (!this.get(id)) return false;
    this.commit({
      sessions: this.data.sessions.filter((s) => s.id !== id),
      pendingDelete: [...this.data.pendingDelete, id],
      open: this.data.open.filter((other) => other !== id),
      lastActive: this.data.lastActive === id ? null : this.data.lastActive,
      // Grupo que fica sem sessões deixa de existir.
      groups: this.data.groups
        .map((g) => ({ ...g, sessions: g.sessions.filter((other) => other !== id) }))
        .filter((g) => g.sessions.length > 0),
    });
    return true;
  }

  groups(): SessionGroup[] {
    return this.data.groups.map((group) => ({ ...group, sessions: [...group.sessions] }));
  }

  /** Cria, ou substitui o de mesmo nome. Sessões desconhecidas ou repetidas são ignoradas. */
  saveGroup(name: unknown, sessionIds: unknown): void {
    const clean = cleanGroupName(name);
    if (!clean || !Array.isArray(sessionIds)) return;
    const members = [...new Set<unknown>(sessionIds)].flatMap((id) => this.get(id)?.id ?? []);
    if (members.length === 0) return;
    const existing = this.data.groups.find((g) => sameName(g.name, clean));
    if (!existing && this.data.groups.length >= GROUPS_MAX) return;
    const group = { id: existing?.id ?? randomUUID(), name: clean, sessions: members };
    const groups = existing
      ? this.data.groups.map((g) => (g.id === group.id ? group : g))
      : [...this.data.groups, group];
    this.commit({ ...this.data, groups });
  }

  deleteGroup(id: unknown): void {
    const groups = this.data.groups.filter((g) => g.id !== id);
    if (groups.length !== this.data.groups.length) this.commit({ ...this.data, groups });
  }

  openIds(): string[] {
    return [...this.data.open];
  }

  setOpen(id: string, open: boolean): void {
    if (!this.get(id) || this.data.open.includes(id) === open) return;
    const next = open ? [...this.data.open, id] : this.data.open.filter((other) => other !== id);
    this.commit({ ...this.data, open: next });
  }

  lastActive(): string | null {
    return this.data.lastActive;
  }

  setLastActive(id: string): void {
    if (this.data.lastActive === id || !this.get(id)) return;
    this.commit({ ...this.data, lastActive: id });
  }

  pendingDelete(): string[] {
    return [...this.data.pendingDelete];
  }

  clearPending(ids: string[]): void {
    if (ids.length === 0) return;
    this.commit({
      ...this.data,
      pendingDelete: this.data.pendingDelete.filter((id) => !ids.includes(id)),
    });
  }

  private commit(next: SessionsFile): void {
    writeJsonAtomic(this.path, { version: FILE_VERSION, ...next });
    this.data = next;
  }
}

function parseSessions(raw: unknown): SessionsFile {
  const data = raw as Partial<Record<keyof SessionsFile | 'version', unknown>>;
  if (
    data.version !== FILE_VERSION ||
    !Array.isArray(data.sessions) ||
    !Array.isArray(data.pendingDelete)
  ) {
    throw new Error('Formato de sessões desconhecido');
  }
  // Os IDs viram nomes de pasta: só UUIDs são aceitos.
  if (!data.pendingDelete.every(isSessionId)) throw new Error('Exclusão pendente inválida');
  const sessions = data.sessions.map((item: unknown): Session => {
    const s = item as Partial<Session>;
    const name = cleanSessionName(s.name);
    if (!isSessionId(s.id) || typeof s.gameId !== 'string' || !name) {
      throw new Error('Sessão inválida');
    }
    const createdAt = String(s.createdAt ?? '');
    const zoom = cleanZoom(s.zoom);
    const muted = s.muted === true;
    const volume = cleanVolume(s.volume);
    return { id: s.id, gameId: s.gameId, name, createdAt, zoom, muted, volume };
  });
  // Campos novos: arquivos gravados antes deles continuam válidos.
  const known = new Set(sessions.map((s) => s.id));
  const isKnown = (id: unknown): id is string => typeof id === 'string' && known.has(id);
  return {
    sessions,
    pendingDelete: data.pendingDelete,
    open: Array.isArray(data.open) ? data.open.filter(isKnown) : [],
    lastActive: isKnown(data.lastActive) ? data.lastActive : null,
    groups: parseGroups(data.groups, isKnown),
  };
}

/** Grupo estranho no arquivo é descartado: não vale a pena recusar as sessões por causa dele. */
function parseGroups(raw: unknown, isKnown: (id: unknown) => id is string): SessionGroup[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item: unknown) => {
    const g = (item ?? {}) as Partial<SessionGroup>;
    const name = cleanGroupName(g.name);
    const sessions = Array.isArray(g.sessions) ? g.sessions.filter(isKnown) : [];
    return typeof g.id === 'string' && name && sessions.length > 0
      ? [{ id: g.id, name, sessions }]
      : [];
  });
}
