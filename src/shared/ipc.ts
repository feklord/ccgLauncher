/**
 * Contrato entre main, preload e renderer.
 * Só tipos e constantes: nada aqui pode depender de Node ou do DOM.
 */
import type { UpdateState } from './update';
import type { SessionActivity } from './activity';
import type { TabShortcut } from './tabs';
import type { FieldErrors, Game, GameInput } from './library';
import type { HibernateMinutes } from './hibernate';
import type { SessionGroup } from './groups';
import type { FeedbackKind } from './feedback';
import type { ThemeName } from './theme';
import type { ClearTarget, MemoryUsage, SessionState, ViewBounds, ZoomStep } from './session';
import type { CloseAction, MemoryMode, RestoreMode, Settings } from './settings';

export type BackupResponse =
  { status: 'cancelled' } | { status: 'done' | 'error'; message: string };

export const IpcChannels = {
  getAppInfo: 'app:get-info',
  libraryList: 'library:list',
  libraryAdd: 'library:add',
  libraryUpdate: 'library:update',
  libraryRemove: 'library:remove',
  libraryPickIcon: 'library:pick-icon',
  /** main -> UI */
  libraryChanged: 'library:changed',
  sessionsList: 'sessions:list',
  sessionsCreate: 'sessions:create',
  sessionsOpen: 'sessions:open',
  sessionsClose: 'sessions:close',
  sessionsReload: 'sessions:reload',
  sessionsRename: 'sessions:rename',
  sessionsDelete: 'sessions:delete',
  sessionsPlace: 'sessions:place',
  sessionsReorder: 'sessions:reorder',
  sessionsGroups: 'sessions:groups',
  sessionsSaveGroup: 'sessions:save-group',
  sessionsDeleteGroup: 'sessions:delete-group',
  backupSave: 'backup:save',
  backupRestore: 'backup:restore',
  feedbackOpen: 'feedback:open',
  feedbackCopy: 'feedback:copy',
  /** main -> UI: atalho de aba digitado. */
  sessionsShortcut: 'sessions:shortcut',
  sessionsSetActive: 'sessions:set-active',
  settingsGet: 'settings:get',
  settingsSetRestore: 'settings:set-restore',
  settingsSetCloseAction: 'settings:set-close-action',
  quit: 'app:quit',
  restart: 'app:restart',
  updatesGet: 'updates:get',
  updatesCheck: 'updates:check',
  updatesInstall: 'updates:install',
  updatesOpenDownloads: 'updates:open-downloads',
  /** main -> UI */
  updatesChanged: 'updates:changed',
  settingsSetMemoryMode: 'settings:set-memory-mode',
  settingsSetHibernate: 'settings:set-hibernate',
  settingsSetTheme: 'settings:set-theme',
  openLogs: 'app:open-logs',
  sessionsMemory: 'sessions:memory',
  sessionsZoom: 'sessions:zoom',
  sessionsSetMuted: 'sessions:set-muted',
  sessionsSetVolume: 'sessions:set-volume',
  sessionsClearData: 'sessions:clear-data',
  settingsSetAutoRecover: 'settings:set-auto-recover',
  /** main -> UI */
  sessionsChanged: 'sessions:changed',
  sessionsActivity: 'sessions:activity',
  sessionsThumbnail: 'sessions:thumbnail',
  /** main -> UI: uma sessão caiu e voltou sozinha. */
  sessionsRecovered: 'sessions:recovered',
  /** main -> UI: mostrar uma sessão (clique numa notificação). */
  sessionsReveal: 'sessions:reveal',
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
  /** Encerra o app de verdade, mesmo com a opção de ir para a bandeja. */
  quit(): Promise<void>;
  /** Fecha e abre o app de novo. */
  restart(): Promise<void>;
  /** Abre a pasta dos registros de erro no explorador de arquivos. */
  openLogs(): Promise<void>;
  library: {
    list(): Promise<LibrarySnapshot>;
    add(input: GameInput): Promise<SaveGameResponse>;
    update(id: string, input: GameInput): Promise<SaveGameResponse>;
    remove(id: string): Promise<Game[]>;
    /** Abre o seletor de arquivos no main; o renderer nunca vê caminhos. */
    pickIcon(): Promise<PickIconResponse>;
    /** A biblioteca mudou sem a interface pedir. Devolve a função que cancela a inscrição. */
    onChanged(listener: (games: Game[]) => void): () => void;
  };
  backup: {
    /** Os diálogos de arquivo abrem no main; o renderer nunca vê caminhos. */
    save(): Promise<BackupResponse>;
    restore(): Promise<BackupResponse>;
  };
  feedback: {
    /** Abre no navegador uma página fixa, já com a versão do app e do sistema. */
    open(kind: FeedbackKind): Promise<void>;
    copy(): Promise<void>;
  };
  settings: {
    get(): Promise<{
      settings: Settings;
      warning: string | null;
      /** O modo em uso agora; difere do salvo até o app ser reiniciado. */
      activeMemoryMode: MemoryMode;
    }>;
    setMemoryMode(mode: MemoryMode): Promise<Settings>;
    setHibernate(minutes: HibernateMinutes): Promise<Settings>;
    setTheme(theme: ThemeName): Promise<Settings>;
    setRestore(mode: RestoreMode): Promise<Settings>;
    setCloseAction(action: CloseAction): Promise<Settings>;
    setAutoRecover(value: boolean): Promise<Settings>;
  };
  updates: {
    get(): Promise<UpdateState>;
    check(): Promise<void>;
    /** Fecha o app, instala a versão já baixada e abre de novo. */
    install(): Promise<void>;
    openDownloads(): Promise<void>;
    /** Devolve a função que cancela a inscrição. */
    onChanged(listener: (state: UpdateState) => void): () => void;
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
    /** Desenha a sessão sobre a interface nesse retângulo, ou a esconde (null). */
    place(id: string, bounds: ViewBounds | null, fit: boolean): Promise<void>;
    memory(): Promise<MemoryUsage>;
    /** Tempo ligado, quedas e histórico, por sessão. */
    activity(): Promise<Record<string, SessionActivity>>;
    /** Miniatura da página, ou null. */
    thumbnail(id: string): Promise<string | null>;
    /** Devolve a função que cancela a inscrição. */
    onRecovered(listener: (event: { id: string; seconds: number }) => void): () => void;
    zoom(id: string, step: ZoomStep): Promise<void>;
    setMuted(id: string, muted: boolean): Promise<void>;
    setVolume(id: string, volume: number): Promise<void>;
    /** Apaga o cache ou todos os dados de navegação da sessão. */
    clearData(id: string, what: ClearTarget): Promise<void>;
    /** Nova ordem das abas. */
    reorder(ids: string[]): Promise<void>;
    groups(): Promise<SessionGroup[]>;
    /** Cria o grupo, ou substitui o de mesmo nome. */
    saveGroup(name: string, sessionIds: string[]): Promise<SessionGroup[]>;
    deleteGroup(id: string): Promise<SessionGroup[]>;
    /** Atalho de aba digitado na interface ou num jogo. Devolve a função que cancela. */
    onShortcut(listener: (shortcut: TabShortcut) => void): () => void;
    /** Informa qual sessão está selecionada. */
    setActive(id: string): Promise<void>;
    /** Devolve a função que cancela a inscrição. */
    onChanged(listener: (sessions: SessionState[]) => void): () => void;
    /** Pedido para mostrar uma sessão. Devolve a função que cancela a inscrição. */
    onReveal(listener: (sessionId: string) => void): () => void;
  };
}
