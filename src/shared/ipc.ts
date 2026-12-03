/**
 * Contrato entre main, preload e renderer.
 * Só tipos e constantes: nada aqui pode depender de Node ou do DOM.
 */
import type { FieldErrors, Game, GameInput } from './library';
import type { SessionState, ViewBounds } from './session';
import type { RestoreMode, Settings } from './settings';

export const IpcChannels = {
  getAppInfo: 'app:get-info',
  libraryList: 'library:list',
  libraryAdd: 'library:add',
  libraryUpdate: 'library:update',
  libraryRemove: 'library:remove',
  libraryPickIcon: 'library:pick-icon',
  sessionsList: 'sessions:list',
  sessionsCreate: 'sessions:create',
  sessionsOpen: 'sessions:open',
  sessionsClose: 'sessions:close',
  sessionsReload: 'sessions:reload',
  sessionsRename: 'sessions:rename',
  sessionsDelete: 'sessions:delete',
  sessionsSetVisible: 'sessions:set-visible',
  settingsGet: 'settings:get',
  settingsSetRestore: 'settings:set-restore',
  /** main -> UI */
  sessionsChanged: 'sessions:changed',
} as const;

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  electron: string;
  chrome: string;
}

export interface LibrarySnapshot {
  games: Game[];
  warning: string | null;
}

export type SaveGameResponse =
  { ok: true; games: Game[] } | { ok: false; errors: FieldErrors; message?: string };

export type PickIconResponse =
  | { status: 'picked'; icon: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export interface SessionsSnapshot {
  sessions: SessionState[];
  /** Sessão reaberta na inicialização, a ser mostrada. */
  restoredId: string | null;
  warning: string | null;
}

/** API exposta ao renderer em `window.ccg`. Manter mínima e explícita. */
export interface CcgApi {
  getAppInfo(): Promise<AppInfo>;
  library: {
    list(): Promise<LibrarySnapshot>;
    add(input: GameInput): Promise<SaveGameResponse>;
    update(id: string, input: GameInput): Promise<SaveGameResponse>;
    remove(id: string): Promise<Game[]>;
    /** Abre o seletor de arquivos no main; o renderer nunca vê caminhos. */
    pickIcon(): Promise<PickIconResponse>;
  };
  settings: {
    get(): Promise<{ settings: Settings; warning: string | null }>;
    setRestore(mode: RestoreMode): Promise<Settings>;
  };
  sessions: {
    list(): Promise<SessionsSnapshot>;
    /** Cria e abre. Devolve o id, ou null se o jogo não existe mais. */
    create(gameId: string, name: string): Promise<string | null>;
    open(id: string): Promise<boolean>;
    /** Libera a memória; o login continua salvo. */
    close(id: string): Promise<void>;
    reload(id: string): Promise<void>;
    rename(id: string, name: string): Promise<void>;
    /** Apaga a sessão e todos os dados de navegação dela. */
    delete(id: string): Promise<void>;
    /** Qual sessão desenhar sobre a interface (null = nenhuma) e onde. */
    setVisible(id: string | null, bounds: ViewBounds | null): Promise<void>;
    /** Devolve a função que cancela a inscrição. */
    onChanged(listener: (sessions: SessionState[]) => void): () => void;
  };
}
