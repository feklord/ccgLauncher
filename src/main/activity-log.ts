import { isSessionId } from '../shared/session';
import {
  dayOf,
  emptyActivity,
  EVENTS_MAX,
  GAP_MAX_MS,
  type ActivityEvent,
  type ActivityKind,
  type SessionActivity,
} from '../shared/activity';
import { readJsonSafe, writeJsonAtomic } from './json-file';

interface ActivityFile {
  day: string;
  sessions: Record<string, SessionActivity>;
}

/** Registro de tempo ligado e quedas. Só horários e ids: nada do que acontece dentro dos jogos. */
export class ActivityLog {
  private data: ActivityFile;
  /** Desde quando cada sessão conectada ainda não foi contada. */
  private readonly since = new Map<string, number>();
  /** Quando caiu cada sessão que ainda não voltou. */
  private readonly fallen = new Map<string, number>();
  private dirty = false;

  constructor(private readonly path: string) {
    let data: ActivityFile | null = null;
    try {
      data = readJsonSafe(path, 'atividade', parseActivity).data;
    } catch (error) {
      // É só histórico: não impede o app de abrir.
      console.error('Não foi possível ler o histórico', error);
    }
    this.data = data ?? { day: '', sessions: {} };
  }

  up(id: string, now: number): void {
    if (!this.since.has(id)) this.since.set(id, now);
  }

  down(id: string, now: number): void {
    this.count(now);
    this.since.delete(id);
    this.save();
  }

  /** Registra uma queda. Falhas repetidas antes de voltar contam uma vez só. */
  drop(id: string, kind: Exclude<ActivityKind, 'back'>, now: number): void {
    this.down(id, now);
    if (this.fallen.has(id)) return;
    this.fallen.set(id, now);
    const entry = this.entry(id);
    entry.drops++;
    this.add(entry, { at: now, kind });
    this.save();
  }

  /** A sessão carregou. Devolve quantos segundos ficou fora, ou null se não tinha caído. */
  back(id: string, auto: boolean, now: number): number | null {
    const fell = this.fallen.get(id);
    if (fell === undefined) return null;
    this.fallen.delete(id);
    const seconds = Math.max(1, Math.round((now - fell) / 1000));
    this.add(this.entry(id), { at: now, kind: 'back', seconds, auto });
    this.save();
    return seconds;
  }

  /** O usuário fechou a sessão: não há mais queda em aberto. */
  closed(id: string, now: number): void {
    this.fallen.delete(id);
    this.down(id, now);
  }

  remove(id: string): void {
    this.since.delete(id);
    this.fallen.delete(id);
    delete this.data.sessions[id];
    this.dirty = true;
    this.save();
  }

  snapshot(now: number): Record<string, SessionActivity> {
    this.count(now);
    return structuredClone(this.data.sessions);
  }

  /** Grava o que foi contado. Chamado de tempos em tempos e ao sair. */
  flush(now: number): void {
    this.count(now);
    this.save();
  }

  private count(now: number): void {
    this.newDay(now);
    for (const [id, from] of this.since) {
      const elapsed = now - from;
      if (elapsed > 0 && elapsed <= GAP_MAX_MS) {
        this.entry(id).uptimeMs += elapsed;
        this.dirty = true;
      }
      this.since.set(id, now);
    }
  }

  private newDay(now: number): void {
    const day = dayOf(now);
    if (this.data.day === day) return;
    this.data.day = day;
    for (const entry of Object.values(this.data.sessions)) {
      entry.uptimeMs = 0;
      entry.drops = 0;
    }
    this.dirty = true;
  }

  private entry(id: string): SessionActivity {
    return (this.data.sessions[id] ??= emptyActivity());
  }

  private add(entry: SessionActivity, event: ActivityEvent): void {
    entry.events = [event, ...entry.events].slice(0, EVENTS_MAX);
    this.dirty = true;
  }

  private save(): void {
    if (!this.dirty) return;
    try {
      writeJsonAtomic(this.path, this.data);
      this.dirty = false;
    } catch (error) {
      console.error('Não foi possível gravar o histórico', error);
    }
  }
}

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;

function parseActivity(raw: unknown): ActivityFile {
  const data = raw as Partial<ActivityFile>;
  if (typeof data.day !== 'string' || typeof data.sessions !== 'object' || !data.sessions) {
    throw new Error('Formato de histórico desconhecido');
  }
  const sessions: Record<string, SessionActivity> = {};
  for (const [id, value] of Object.entries(data.sessions)) {
    if (!isSessionId(id)) continue;
    const item = (value ?? {}) as Partial<SessionActivity>;
    const events = Array.isArray(item.events) ? item.events : [];
    sessions[id] = {
      uptimeMs: count(item.uptimeMs),
      drops: count(item.drops),
      events: events
        .filter((e) => typeof e?.at === 'number' && ['error', 'crashed', 'back'].includes(e.kind))
        .slice(0, EVENTS_MAX),
    };
  }
  return { day: data.day, sessions };
}
