import {
  app,
  session as electronSession,
  WebContentsView,
  type BrowserWindow,
  type ProcessMetric,
  type WebContents,
  type Session,
} from 'electron';
import { freemem } from 'node:os';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { AUDIO_SET, cleanVolume, VOLUME_MAX } from '../shared/audio';
import {
  fitZoom,
  isClearTarget,
  isSessionId,
  isZoomStep,
  stepZoom,
  type ClearTarget,
  partitionDirName,
  partitionName,
  type MemoryUsage,
  type SessionState,
  type SessionStatus,
  type ViewBounds,
} from '../shared/session';
import { retryDelay, STABLE_AFTER, type FailureKind } from '../shared/recovery';
import type { Game } from '../shared/library';
import type { RestoreMode } from '../shared/settings';
import { GAME_WEB_PREFERENCES, guardGameContents, hardenGameSession } from './game-security';
import type { ActivityLog } from './activity-log';
import type { LibraryStore } from './library-store';
import type { Log } from './logger';
import type { SessionStore } from './session-store';

interface OpenSession {
  view: WebContentsView;
  status: Exclude<SessionStatus, 'closed'>;
  error: string | null;
  popups: Set<BrowserWindow>;
  /** A página atual foi carregada já com o controle de volume. */
  volumeReady: boolean;
  /** Escala automática: menor que 1 quando está num painel da grade. */
  fit: number;
  /** Escala final aplicada à página (automática vezes a do usuário). */
  zoom: number;
  /** Tentativas automáticas já feitas, por tipo de falha. */
  attempts: Record<FailureKind, number>;
  retryTimer?: NodeJS.Timeout;
  stableTimer?: NodeJS.Timeout;
  /** O usuário pediu para recarregar: a volta não conta como automática. */
  manual?: boolean;
  /** Última miniatura da página, só em memória. */
  thumbnail?: string;
}

export interface ManagerOptions {
  onChange: (sessions: SessionState[]) => void;
  autoRecover: () => boolean;
  log: Log;
  /** A última sessão foi fechada há pouco: dá para soltar memória de reserva. */
  releaseMemory: () => void;
  /** Captura os atalhos do app digitados dentro de um jogo. */
  watchKeys: (contents: WebContents) => void;
  /** A página de um jogo sem ícone anunciou o dela. */
  iconFound: (gameId: string, ses: Session, urls: string[]) => void;
  /** Uma sessão parou e não vai se recuperar sozinha. */
  needsAttention: (sessionId: string, title: string, body: string) => void;
  /** Uma sessão que tinha caído voltou sem o usuário fazer nada. */
  recovered: (sessionId: string, seconds: number) => void;
}

const VOLUME_SCRIPT = 'ccg-volume';

/** Registra o controle de volume nas próximas páginas carregadas por esta sessão. */
function prepareVolume(ses: Session): void {
  if (ses.getPreloadScripts().some((script) => script.id === VOLUME_SCRIPT)) return;
  ses.registerPreloadScript({
    id: VOLUME_SCRIPT,
    type: 'frame',
    filePath: join(__dirname, '../preload/game-audio.js'),
  });
}

/** Os processos dos jogos levam cerca de 30 s para sair depois de fechados. */
const RELEASE_AFTER_MS = 35_000;

/** Largura das miniaturas do Painel. */
const THUMBNAIL_WIDTH = 320;

/**
 * Memória própria do processo, em KB. O conjunto de trabalho conta várias vezes o que os processos
 * compartilham; só o usamos onde a medida exata não existe (fora do Windows).
 */
const ownMemory = (metric: ProcessMetric) =>
  metric.memory.privateBytes ?? metric.memory.workingSetSize;

/** Erro -3 do Chromium: navegação interrompida por outra; não é falha. */
const ERR_ABORTED = -3;

/** Cria, mostra e encerra as views de jogo. Cada sessão tem sua própria partition. */
export class SessionManager {
  private readonly open = new Map<string, OpenSession>();
  /** Partitions usadas nesta execução, para gravar tudo antes de sair. */
  private readonly used = new Set<string>();
  private window: BrowserWindow | null = null;
  private releaseTimer?: NodeJS.Timeout;
  /** Sessão reaberta na inicialização que a interface deve mostrar. */
  private restored: string | null = null;
  private bounds: ViewBounds = { x: 0, y: 0, width: 1024, height: 700 };

  constructor(
    private readonly store: SessionStore,
    private readonly library: LibraryStore,
    private readonly options: ManagerOptions,
    private readonly activity: ActivityLog,
  ) {}

  /** Apaga as pastas de sessões excluídas. Chamar antes de abrir qualquer sessão. */
  purgeDeleted(): void {
    const done = this.store.pendingDelete().filter((id) => {
      try {
        rmSync(join(app.getPath('sessionData'), 'Partitions', partitionDirName(id)), {
          recursive: true,
          force: true,
        });
        return true;
      } catch (error) {
        console.error('Não foi possível apagar os dados da sessão', id, error);
        return false;
      }
    });
    this.store.clearPending(done);
  }

  attach(window: BrowserWindow): void {
    this.window = window;
    // Se a interface recarregar, ela reenviará o que deve ficar visível.
    window.webContents.on('did-start-loading', () => this.hideAll());
  }

  /**
   * Chamar quando a janela vai mesmo fechar. As views não são destruídas junto
   * com ela, então encerramos explicitamente.
   */
  detach(): void {
    this.closeAll();
    this.window = null;
  }

  /** Reabre sessões conforme a preferência. Chamar uma vez, depois de attach(). */
  restore(mode: RestoreMode): void {
    const wasOpen = this.store.openIds();
    const last = this.store.lastActive();
    const wanted =
      mode === 'open' ? wasOpen : mode === 'last' ? wasOpen.filter((id) => id === last) : [];
    // O que não for reaberto passa a contar como fechado.
    for (const id of wasOpen) if (!wanted.includes(id)) this.store.setOpen(id, false);
    for (const id of wanted) this.openSession(id);
    this.restored = (last && this.open.has(last) ? last : [...this.open.keys()][0]) ?? null;
  }

  restoredId(): string | null {
    return this.restored && this.open.has(this.restored) ? this.restored : null;
  }

  list(): SessionState[] {
    return this.store.list().map((saved) => {
      const live = this.open.get(saved.id);
      return {
        ...saved,
        status: live?.status ?? 'closed',
        error: live?.error ?? null,
        volumePending: Boolean(live && saved.volume < VOLUME_MAX && !live.volumeReady),
      };
    });
  }

  /** Cria uma sessão nova e já a abre. Devolve o id, ou null se o jogo não existe. */
  create(gameId: unknown, name: unknown): string | null {
    const game = this.library.list().find((g) => g.id === gameId);
    if (!game) return null;
    const saved = this.store.create(game.id, name);
    this.openSession(saved.id);
    return saved.id;
  }

  openSession(id: unknown): boolean {
    const saved = this.store.get(id);
    const window = this.window;
    if (!saved || !window) return false;
    if (this.open.has(saved.id)) return true;
    const game = this.library.list().find((g) => g.id === saved.gameId);
    if (!game) return false;

    const partition = partitionName(saved.id);
    hardenGameSession(electronSession.fromPartition(partition), () => {
      const current = this.gameOf(saved.id);
      return current?.notifications ? current.url : null;
    });
    this.used.add(partition);

    const view = new WebContentsView({ webPreferences: { ...GAME_WEB_PREFERENCES, partition } });
    view.setBackgroundColor('#ffffff');
    view.setBounds(this.scaled(this.bounds));
    view.setVisible(false);
    const entry: OpenSession = {
      view,
      status: 'loading',
      error: null,
      popups: new Set(),
      volumeReady: false,
      fit: 1,
      zoom: saved.zoom,
      attempts: { error: 0, crashed: 0 },
    };
    view.webContents.setAudioMuted(saved.muted);
    if (saved.volume < VOLUME_MAX) prepareVolume(view.webContents.session);
    this.open.set(saved.id, entry);
    window.contentView.addChildView(view);
    this.watch(saved.id, entry);

    this.store.setOpen(saved.id, true);
    this.load(entry, game.url);
    this.emit();
    return true;
  }

  /** Libera a memória. Cookies e dados da sessão continuam salvos. */
  close(id: unknown): void {
    const entry = typeof id === 'string' ? this.open.get(id) : undefined;
    if (!entry) return;
    this.dispose(id as string, entry);
    this.activity.closed(id as string, Date.now());
    // Só um fechamento pedido conta; encerrar o app mantém a sessão como aberta.
    this.store.setOpen(id as string, false);
    this.emit();
  }

  closeAll(): void {
    for (const [id, entry] of [...this.open]) this.dispose(id, entry);
  }

  /** Recarregar pedido pelo usuário: zera a contagem de tentativas. */
  reload(id: unknown): void {
    if (!isSessionId(id)) return;
    const entry = this.open.get(id);
    if (!entry) return;
    entry.attempts = { error: 0, crashed: 0 };
    entry.manual = true;
    clearTimeout(entry.retryTimer);
    if (entry.status === 'ready' || entry.status === 'loading') {
      entry.view.webContents.reload();
      return;
    }
    this.loadGame(id, entry);
  }

  /** Memória aproximada de cada sessão aberta e do app inteiro, em MB. */
  memory(): MemoryUsage {
    const metrics = app.getAppMetrics();
    const toMb = (kb: number) => Math.round(kb / 1024);
    const sessions: Record<string, number> = {};
    const cpu: Record<string, number> = {};
    const oneDecimal = (value: number) => Math.round(value * 10) / 10;
    for (const [id, entry] of this.open) {
      const pid = entry.view.webContents.getOSProcessId();
      const found = metrics.find((metric) => metric.pid === pid);
      if (!found) continue;
      sessions[id] = toMb(ownMemory(found));
      cpu[id] = oneDecimal(found.cpu.percentCPUUsage);
    }
    const totalCpu = oneDecimal(metrics.reduce((sum, m) => sum + m.cpu.percentCPUUsage, 0));
    const total = metrics.reduce((sum, metric) => sum + ownMemory(metric), 0);
    // O macOS usa a memória ociosa como cache: o número "livre" dele alarmaria sem motivo.
    const freeMb = process.platform === 'darwin' ? null : toMb(freemem() / 1024);
    return { sessions, totalMb: toMb(total), freeMb, cpu, totalCpu };
  }

  /** A lista mudou por fora (backup restaurado): avisa a interface. */
  refresh(): void {
    this.emit();
  }

  rename(id: unknown, name: unknown): void {
    if (this.store.rename(id, name)) this.emit();
  }

  /** Fecha a sessão e apaga cookies, armazenamento e cache dela. */
  async delete(id: unknown): Promise<void> {
    if (!isSessionId(id) || !this.store.get(id)) return;
    this.close(id);
    const ses = electronSession.fromPartition(partitionName(id));
    // Registra a exclusão primeiro: se o app cair, a pasta é apagada na próxima abertura.
    this.store.remove(id);
    this.activity.remove(id);
    this.emit();
    await this.wipe(ses, 'all');
  }

  async deleteByGame(gameId: unknown): Promise<void> {
    for (const saved of this.store.list()) {
      if (saved.gameId === gameId) await this.delete(saved.id);
    }
  }

  /**
   * Desenha uma sessão no retângulo dado, ou a esconde (bounds null).
   * Com `fit`, a página é reduzida para caber num painel pequeno.
   */
  place(id: unknown, bounds: ViewBounds | null, fit: boolean): void {
    const entry = typeof id === 'string' ? this.open.get(id) : undefined;
    if (!entry) return;
    if (bounds) {
      this.bounds = bounds;
      entry.view.setBounds(this.scaled(bounds));
      entry.fit = fit ? fitZoom(bounds) : 1;
      this.applyZoom(id as string, entry);
    }
    // Saindo da tela: guarda como a página estava, para a miniatura.
    else if (entry.view.getVisible()) void this.capture(entry);
    entry.view.setVisible(bounds !== null);
  }

  /** Miniatura da página (data URL), ou null se ainda não deu para desenhar. */
  async thumbnail(id: unknown): Promise<string | null> {
    const entry = typeof id === 'string' ? this.open.get(id) : undefined;
    if (!entry) return null;
    await this.capture(entry);
    return entry.thumbnail ?? null;
  }

  private async capture(entry: OpenSession): Promise<void> {
    if (entry.status !== 'ready' || entry.view.webContents.isDestroyed()) return;
    try {
      // Uma página escondida pode nunca responder: não esperamos para sempre.
      const image = await Promise.race([
        entry.view.webContents.capturePage(undefined, { stayHidden: true }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500).unref()),
      ]);
      if (image && !image.isEmpty()) {
        entry.thumbnail = image.resize({ width: THUMBNAIL_WIDTH }).toDataURL();
      }
    } catch {
      // Fica a miniatura anterior.
    }
  }

  zoom(id: unknown, step: unknown): void {
    if (!isSessionId(id) || !isZoomStep(step)) return;
    const saved = this.store.get(id);
    if (!saved) return;
    this.store.setZoom(id, stepZoom(saved.zoom, step));
    const entry = this.open.get(id);
    if (entry) this.applyZoom(id, entry);
    this.emit();
  }

  setMuted(id: unknown, muted: unknown): void {
    if (!isSessionId(id) || typeof muted !== 'boolean' || !this.store.get(id)) return;
    this.store.setMuted(id, muted);
    const entry = this.open.get(id);
    if (entry) {
      entry.view.webContents.setAudioMuted(muted);
      for (const popup of entry.popups) popup.webContents.setAudioMuted(muted);
    }
    this.emit();
  }

  setVolume(id: unknown, volume: unknown): void {
    if (!isSessionId(id) || typeof volume !== 'number' || !this.store.get(id)) return;
    const level = cleanVolume(volume);
    this.store.setVolume(id, level);
    if (level < VOLUME_MAX) prepareVolume(electronSession.fromPartition(partitionName(id)));
    const entry = this.open.get(id);
    if (entry) {
      const pages = [entry.view.webContents, ...[...entry.popups].map((p) => p.webContents)];
      for (const page of pages) page.send(AUDIO_SET, level);
    }
    this.emit();
  }

  /**
   * Responde ao preload de uma página de jogo: qual volume aplicar. Quem não for uma sessão aberta
   * recebe 100, que não altera nada.
   */
  volumeFor(contents: WebContents): number {
    for (const [id, entry] of this.open) {
      const main = entry.view.webContents === contents;
      if (!main && ![...entry.popups].some((popup) => popup.webContents === contents)) continue;
      const level = this.store.get(id)?.volume ?? VOLUME_MAX;
      if (main && level < VOLUME_MAX && !entry.volumeReady) {
        entry.volumeReady = true;
        this.emit();
      }
      return level;
    }
    return VOLUME_MAX;
  }

  /** Apaga o cache, ou todos os dados (sai da conta). Reabre a sessão se estava aberta. */
  async clearData(id: unknown, what: unknown): Promise<void> {
    if (!isSessionId(id) || !isClearTarget(what) || !this.store.get(id)) return;
    const wasOpen = this.open.has(id);
    // A página é encerrada antes, para não regravar o que está sendo apagado.
    this.close(id);
    await this.wipe(electronSession.fromPartition(partitionName(id)), what);
    if (wasOpen) this.openSession(id);
  }

  private async wipe(ses: Session, what: ClearTarget): Promise<void> {
    if (what === 'all') {
      await ses.clearStorageData();
      await ses.clearAuthCache();
      await ses.cookies.flushStore();
    }
    await ses.clearCache();
  }

  private applyZoom(id: string, entry: OpenSession): void {
    const user = this.store.get(id)?.zoom ?? 1;
    entry.zoom = Math.round(entry.fit * user * 100) / 100;
    entry.view.webContents.setZoomFactor(entry.zoom);
  }

  reorder(ids: unknown): void {
    if (this.store.reorder(ids)) this.emit();
  }

  /** Lembra a sessão selecionada, para a próxima abertura do app. */
  setActive(id: unknown): void {
    if (typeof id === 'string' && this.open.has(id)) this.store.setLastActive(id);
  }

  private hideAll(): void {
    for (const entry of this.open.values()) entry.view.setVisible(false);
  }

  /** Força a gravação de cookies e local storage em disco. */
  async flush(): Promise<void> {
    this.activity.flush(Date.now());
    await Promise.all(
      [...this.used].map(async (partition) => {
        const ses = electronSession.fromPartition(partition);
        ses.flushStorageData();
        await ses.cookies.flushStore();
      }),
    );
  }

  private scaled(bounds: ViewBounds): ViewBounds {
    // A interface mede em pixels CSS; o zoom da janela muda essa escala.
    const zoom = this.window?.webContents.getZoomFactor() ?? 1;
    return {
      x: Math.round(bounds.x * zoom),
      y: Math.round(bounds.y * zoom),
      width: Math.round(bounds.width * zoom),
      height: Math.round(bounds.height * zoom),
    };
  }

  private load(entry: OpenSession, url: string): void {
    // A falha chega por 'did-fail-load'; aqui só evitamos a rejeição solta.
    entry.view.webContents.loadURL(url).catch(() => undefined);
  }

  private loadGame(id: string, entry: OpenSession): void {
    const game = this.gameOf(id);
    if (game) this.load(entry, game.url);
  }

  private gameOf(sessionId: string): Game | undefined {
    const gameId = this.store.get(sessionId)?.gameId;
    return this.library.list().find((g) => g.id === gameId);
  }

  /** Marca a falha e, se permitido, agenda uma nova tentativa. */
  private fail(id: string, entry: OpenSession, kind: FailureKind, message: string): void {
    if (this.open.get(id) !== entry) return;
    clearTimeout(entry.retryTimer);
    clearTimeout(entry.stableTimer);
    let error = message;
    let retrying = false;
    if (this.options.autoRecover()) {
      const delay = retryDelay(kind, entry.attempts[kind]);
      if (delay === null) {
        error += ' As tentativas automáticas acabaram.';
      } else {
        retrying = true;
        entry.attempts[kind]++;
        error += ` Nova tentativa automática em ${delay} s.`;
        entry.retryTimer = setTimeout(() => {
          // A opção pode ter sido desligada durante a espera.
          if (this.open.get(id) === entry && this.options.autoRecover()) this.loadGame(id, entry);
        }, delay * 1000);
      }
    }
    this.options.log(`sessao ${id}: ${error}`);
    entry.manual = false;
    this.activity.drop(id, kind, Date.now());
    this.update(id, entry, kind, error);
    if (!retrying) this.askForAttention(id);
  }

  private askForAttention(id: string): void {
    const saved = this.store.get(id);
    const game = this.gameOf(id);
    if (!saved || !game?.notifications) return;
    this.options.log(`sessao ${id}: avisando o usuario`);
    this.options.needsAttention(
      id,
      `${game.name}: ${saved.name} parou`,
      'Clique para ver a sessão.',
    );
  }

  private succeed(id: string, entry: OpenSession): void {
    entry.attempts.error = 0;
    clearTimeout(entry.stableTimer);
    entry.stableTimer = setTimeout(() => (entry.attempts.crashed = 0), STABLE_AFTER * 1000);
    this.update(id, entry, 'ready');
    const auto = !entry.manual;
    entry.manual = false;
    const seconds = this.activity.back(id, auto, Date.now());
    if (seconds !== null && auto) this.options.recovered(id, seconds);
  }

  private update(
    id: string,
    entry: OpenSession,
    status: OpenSession['status'],
    error: string | null = null,
  ): void {
    if (this.open.get(id) !== entry) return;
    if (status === 'ready') this.activity.up(id, Date.now());
    else this.activity.down(id, Date.now());
    if (entry.status === status && entry.error === error) return;
    entry.status = status;
    entry.error = error;
    this.emit();
  }

  private watch(id: string, entry: OpenSession): void {
    const contents = entry.view.webContents;
    this.options.watchKeys(contents);

    contents.on('did-start-navigation', (details) => {
      if (!details.isMainFrame || details.isSameDocument) return;
      clearTimeout(entry.retryTimer);
      // Documento novo: o preload avisa de novo se aplicar o volume.
      entry.volumeReady = false;
      this.update(id, entry, 'loading');
    });
    contents.on('did-fail-load', (_event, code, description, _url, isMainFrame) => {
      if (!isMainFrame || code === ERR_ABORTED) return;
      this.fail(id, entry, 'error', `Não foi possível abrir o jogo (${description || code}).`);
    });
    // O Chromium guarda o zoom por site: reaplicamos o do painel atual.
    contents.on('page-favicon-updated', (_event, urls) => {
      const game = this.gameOf(id);
      if (game && !game.icon) this.options.iconFound(game.id, contents.session, urls);
    });
    contents.on('did-finish-load', () => contents.setZoomFactor(entry.zoom));
    contents.on('did-stop-loading', () => {
      if (entry.status === 'loading') this.succeed(id, entry);
    });
    contents.on('render-process-gone', (_event, details) => {
      // Encerramento pedido por nós não é travamento.
      if (details.reason === 'clean-exit') return;
      this.fail(id, entry, 'crashed', `A sessão parou de funcionar (${details.reason}).`);
    });
    // Jogos com aviso "deseja sair?" não podem travar o recarregar.
    contents.on('will-prevent-unload', (event) => event.preventDefault());
    // A própria página chamou window.close().
    contents.once('destroyed', () => {
      if (this.open.get(id) === entry) this.close(id);
    });

    guardGameContents(
      contents,
      () => this.window,
      (popup) => {
        entry.popups.add(popup);
        popup.webContents.setAudioMuted(this.store.get(id)?.muted ?? false);
        popup.once('closed', () => entry.popups.delete(popup));
      },
    );
  }

  private dispose(id: string, entry: OpenSession): void {
    this.open.delete(id);
    this.activity.down(id, Date.now());
    clearTimeout(entry.retryTimer);
    clearTimeout(entry.stableTimer);
    for (const popup of entry.popups) if (!popup.isDestroyed()) popup.destroy();
    if (this.window && !this.window.isDestroyed()) {
      this.window.contentView.removeChildView(entry.view);
    }
    if (!entry.view.webContents.isDestroyed()) entry.view.webContents.close();
  }

  private scheduleRelease(): void {
    clearTimeout(this.releaseTimer);
    if (this.open.size > 0 || this.used.size === 0) return;
    this.releaseTimer = setTimeout(() => this.options.releaseMemory(), RELEASE_AFTER_MS);
    this.releaseTimer.unref();
  }

  private emit(): void {
    this.scheduleRelease();
    this.options.onChange(this.list());
  }
}
