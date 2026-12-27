import {
  test,
  expect,
  _electron as electron,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SessionsSnapshot } from '../../src/shared/ipc';
import { paletteOf } from '../../src/shared/theme';

let app: ElectronApplication;
let win: Page;
let userData: string;
let server: Server;
let gameUrl: string;

/** Jogo falso local: não dependemos de sites de terceiros nem de login real. */
test.beforeAll(async () => {
  server = createServer((_req, res) => {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end('<!doctype html><title>Jogo de teste</title><h1>Jogo</h1>');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  gameUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});

test.afterAll(() => new Promise((resolve) => server.close(resolve)));

async function launch() {
  app = await electron.launch({ args: ['.', `--user-data-dir=${userData}`] });
  // Com sessões reabertas, a primeira "janela" pode ser a de um jogo: escolhemos a da interface.
  const isUi = (page: Page) => page.url().startsWith('file:');
  await app.firstWindow();
  await expect.poll(() => app.windows().some(isUi)).toBe(true);
  win = app.windows().find(isUi)!;
  // Espera a interface: antes disso a ponte do preload ainda não existe.
  await win.locator('h1').waitFor({ state: 'attached' });
  // A pergunta do X é um diálogo nativo: respondemos "bandeja" e contamos as vezes.
  await app.evaluate(({ dialog }) => {
    const g = globalThis as unknown as { asked: number };
    g.asked = 0;
    dialog.showMessageBox = (async () => {
      g.asked++;
      return { response: 0, checkboxChecked: false };
    }) as typeof dialog.showMessageBox;
  });
}

test.beforeEach(async () => {
  userData = mkdtempSync(join(tmpdir(), 'ccg-e2e-'));
  await launch();
});

test.afterEach(async () => {
  await app.close();
  rmSync(userData, { recursive: true, force: true });
});

async function addGame(url = gameUrl) {
  await win.getByRole('button', { name: 'Adicionar jogo' }).click();
  await win.getByLabel('Nome').fill('Teste');
  await win.getByLabel('Endereço (URL)').fill(url);
  await win.getByRole('button', { name: 'Salvar' }).click();
}

async function newSession(name: string) {
  await win.getByRole('button', { name: 'Biblioteca' }).click();
  await win.getByRole('button', { name: 'Abrir Teste' }).click();
  await win.getByLabel('Nome da nova sessão (opcional)').fill(name);
  await win.getByRole('button', { name: 'Nova sessão' }).click();
  await expect(win.getByRole('status')).toHaveText('Aberta');
}

const snapshot = () =>
  win.evaluate(() =>
    (
      globalThis as unknown as { ccg: { sessions: { list(): Promise<SessionsSnapshot> } } }
    ).ccg.sessions.list(),
  );

async function idOf(name: string): Promise<string> {
  const found = (await snapshot()).sessions.find((s) => s.name === name);
  if (!found) throw new Error(`sessão ${name} não encontrada`);
  return found.id;
}

/** Executa código dentro da página do jogo de uma sessão. */
function inGame<T>(sessionId: string, code: string): Promise<T> {
  return app.evaluate(
    async ({ webContents }, [id, script]) => {
      const target = webContents
        .getAllWebContents()
        .find((wc) => wc.session.storagePath?.endsWith(`session-${id}`));
      if (!target) throw new Error('view da sessão não encontrada');
      return target.executeJavaScript(script!, true);
    },
    [sessionId, code],
  ) as Promise<T>;
}

const gameViews = () =>
  app.evaluate(
    ({ webContents }) =>
      webContents.getAllWebContents().filter((wc) => wc.session.storagePath?.includes('session-'))
        .length,
  );

const expectStatuses = (statuses: string[]) =>
  expect.poll(async () => (await snapshot()).sessions.map((s) => s.status)).toEqual(statuses);

async function restart() {
  await app.close();
  await launch();
}

async function chooseOnStart(label: string) {
  await win.getByRole('button', { name: 'Configurações' }).click();
  if (label === 'Só quando eu pedir') {
    await win.getByRole('button', { name: 'Estabilidade' }).click();
  }
  // O botão só marca depois que o processo principal grava: click, e então esperar.
  await win.getByLabel(label).click();
  await expect(win.getByLabel(label)).toBeChecked();
}

const WRITE = (value: string) =>
  `document.cookie = 'login=${value}; max-age=3600'; localStorage.setItem('login', '${value}'); true`;
const READ = `({ cookie: document.cookie, local: localStorage.getItem('login') })`;
const EMPTY = { cookie: '', local: null };
const saved = (value: string) => ({ cookie: `login=${value}`, local: value });

test('duas sessões do mesmo jogo ficam isoladas e o login persiste após reiniciar', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  const a = await idOf('Principal');
  const b = await idOf('Reserva');
  expect(await gameViews()).toBe(2);

  await inGame(a, WRITE('ana'));
  expect(await inGame(b, READ)).toEqual(EMPTY);
  await inGame(b, WRITE('bia'));
  expect(await inGame(a, READ)).toEqual(saved('ana'));

  await app.close();
  await launch();
  // Padrão: as sessões abertas voltam sozinhas.
  await expectStatuses(['ready', 'ready']);
  expect(await inGame(a, READ)).toEqual(saved('ana'));
  expect(await inGame(b, READ)).toEqual(saved('bia'));
});

test('fechar mantém o login; excluir apaga os dados', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  const a = await idOf('Principal');
  const b = await idOf('Reserva');
  await inGame(b, WRITE('bia'));

  await win.getByRole('button', { name: 'Fechar Reserva' }).click();
  await expect(win.getByRole('status')).toHaveText('Fechada');
  expect(await gameViews()).toBe(1);
  await win.getByRole('button', { name: 'Abrir sessão' }).click();
  await expect(win.getByRole('status')).toHaveText('Aberta');
  expect(await inGame(b, READ)).toEqual(saved('bia'));

  const folder = join(userData, 'Partitions', `session-${b}`);
  expect(existsSync(folder)).toBe(true);
  await win.getByRole('button', { name: 'Excluir Reserva' }).click();
  await win.getByRole('button', { name: 'Excluir sessão' }).click();
  await expect.poll(async () => (await snapshot()).sessions.map((s) => s.id)).toEqual([a]);

  // A pasta some na abertura seguinte, quando o Chromium já a liberou.
  await app.close();
  await launch();
  expect(existsSync(folder)).toBe(false);
});

test('renomear não troca o armazenamento da sessão', async () => {
  await addGame();
  await newSession('Antigo');
  const id = await idOf('Antigo');
  await inGame(id, WRITE('ana'));
  await win.getByRole('button', { name: 'Renomear Antigo' }).click();
  await win.getByLabel('Nome da sessão').fill('Novo');
  await win.getByRole('button', { name: 'Salvar' }).click();
  await expect(accounts()).toContainText('Novo');
  expect(await idOf('Novo')).toBe(id);
  expect(await inGame(id, READ)).toEqual(saved('ana'));
});

test('a página do jogo não tem acesso ao app nem ao Node', async () => {
  await addGame();
  await newSession('Principal');
  const id = await idOf('Principal');
  expect(await inGame(id, `[typeof window.ccg, typeof require, typeof process].join(',')`)).toBe(
    'undefined,undefined,undefined',
  );
});

test('popup de login usa a mesma sessão; link externo vai para o navegador', async () => {
  await app.evaluate(({ shell }) => {
    const g = globalThis as unknown as { opened: string[] };
    g.opened = [];
    shell.openExternal = async (url: string) => void g.opened.push(url);
  });
  await addGame();
  await newSession('Principal');
  const id = await idOf('Principal');

  await inGame(id, `window.open('${gameUrl}login', 'login', 'width=400,height=500'); true`);
  await expect.poll(gameViews).toBe(2);

  await inGame(id, `window.open('https://exemplo.com/ajuda', '_blank'); true`);
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
    .toEqual(['https://exemplo.com/ajuda']);

  // Fechar a sessão fecha também o popup.
  await win.getByRole('button', { name: 'Fechar Principal' }).click();
  await expect.poll(gameViews).toBe(0);
});

test('mostra erro quando o endereço não abre', async () => {
  // Porta 1: nada escutando.
  await addGame('http://127.0.0.1:1/');
  await win.getByRole('button', { name: 'Abrir Teste' }).click();
  await win.getByRole('button', { name: 'Nova sessão' }).click();
  await expect(win.getByRole('alert')).toContainText('Não foi possível abrir o jogo');
  await win.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(win.getByRole('alert')).toContainText('Não foi possível abrir o jogo');
});

test('uma sessão que trava pode ser recuperada sem afetar a outra', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  const a = await idOf('Principal');
  const b = await idOf('Reserva');
  await app.evaluate(({ webContents }, id) => {
    webContents
      .getAllWebContents()
      .find((wc) => wc.session.storagePath?.endsWith(`session-${id}`))!
      .forcefullyCrashRenderer();
  }, b);
  await expect(win.getByRole('status')).toHaveText('Travou');
  expect(await inGame(a, 'document.title')).toBe('Jogo de teste');
  await win.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(win.getByRole('status')).toHaveText('Aberta');
  expect(await inGame(b, 'document.title')).toBe('Jogo de teste');
});

test('só a sessão ativa aparece, e some fora da tela de sessões', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  await win.getByRole('button', { name: 'Ver uma' }).click();
  const visible = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!
        .contentView.children.filter((view) => view.getVisible())
        .map((view) => view.getBounds()),
    );
  await expect.poll(async () => (await visible()).length).toBe(1);
  const box = await win.getByTestId('game-area').boundingBox();
  expect(Math.abs((await visible())[0]!.width - box!.width)).toBeLessThanOrEqual(2);

  await win.getByRole('button', { name: 'Renomear Reserva' }).click();
  await expect.poll(async () => (await visible()).length).toBe(0);
  await win.getByRole('button', { name: 'Cancelar' }).click();
  await win.getByRole('button', { name: 'Configurações' }).click();
  await expect.poll(async () => (await visible()).length).toBe(0);
  // Escondida, a página continua se considerando ativa.
  expect(await inGame(await idOf('Principal'), 'document.visibilityState')).toBe('visible');
});

test('remover o jogo remove as sessões, e o app encerra com sessões abertas', async () => {
  await addGame();
  await newSession('Principal');
  await win.getByRole('button', { name: 'Biblioteca' }).click();
  await win.getByRole('button', { name: 'Remover Teste' }).click();
  await expect(win.getByRole('dialog')).toContainText('1 sessão(ões)');
  await win.getByRole('dialog').getByRole('button', { name: 'Remover' }).click();
  await expect.poll(async () => (await snapshot()).sessions).toEqual([]);

  await addGame();
  await newSession('Outra');
  await chooseOnStart('Encerrar o app');
  const exited = new Promise<number | null>((resolve) => app.process().once('exit', resolve));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close());
  expect(await exited).toBe(0);
});

test('ao iniciar, reabre as sessões abertas e mostra a última usada', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  await newSession('Fechada');
  await win.getByRole('button', { name: 'Fechar Fechada' }).click();
  await accounts().getByText('Principal').click();
  await expect(win.locator('.panel.active strong')).toHaveText('Principal');

  await restart();
  await expect(win.getByRole('heading', { name: 'Sessões' })).toBeVisible();
  await expect(win.locator('.panel.active strong')).toHaveText('Principal');
  await expectStatuses(['ready', 'ready', 'closed']);
});

test('a configuração permite reabrir só a última sessão, ou nenhuma', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');

  await chooseOnStart('Reabrir só a última sessão usada');
  await restart();
  await expectStatuses(['closed', 'ready']);
  await expect(win.locator('.panel.active strong')).toHaveText('Reserva');

  await chooseOnStart('Não reabrir nada');
  await restart();
  await expect(win.getByRole('heading', { name: 'Biblioteca' })).toBeVisible();
  await expectStatuses(['closed', 'closed']);
  expect(await gameViews()).toBe(0);
});

test('expandir recolhe o menu, mostra as abas e é lembrado', async () => {
  await addGame();
  await newSession('Principal');
  const area = () => win.getByTestId('game-area').boundingBox();
  const before = (await area())!;

  await win.getByRole('button', { name: 'Expandir jogo' }).click();
  await expect(win.getByRole('navigation')).toBeHidden();
  await expect(win.getByRole('list', { name: 'Lista de sessões' })).toBeVisible();
  const after = (await area())!;
  // Sem a barra lateral e o painel da conta, o jogo fica bem mais largo.
  expect(after.width).toBeGreaterThan(before.width + 50);
  expect(after.height).toBeGreaterThanOrEqual(before.height);

  await restart();
  await expect(win.getByRole('button', { name: 'Mostrar menu' })).toBeVisible();
  await win.getByRole('button', { name: 'Mostrar menu' }).click();
  await expect(win.getByRole('navigation')).toBeVisible();
});

/** Retângulos e zoom das páginas de jogo que estão na tela. */
const shown = () =>
  app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!
      .contentView.children.filter((view) => view.getVisible())
      .map((view) => ({
        ...view.getBounds(),
        zoom: (
          view as unknown as { webContents: Electron.WebContents }
        ).webContents.getZoomFactor(),
      })),
  );

test('a grade mostra quatro sessões sem sobrepor, e a quinta vai para outra página', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(1024, 700));
  await addGame();
  for (const name of ['Um', 'Dois', 'Três', 'Quatro']) await newSession(name);
  await expect.poll(async () => (await shown()).length).toBe(4);

  const views = await shown();
  for (const [i, a] of views.entries()) {
    expect(a.zoom).toBeLessThan(1);
    for (const b of views.slice(i + 1)) {
      const apart =
        a.x + a.width <= b.x ||
        b.x + b.width <= a.x ||
        a.y + a.height <= b.y ||
        b.y + b.height <= a.y;
      expect(apart).toBe(true);
    }
  }

  await newSession('Cinco');
  await expect.poll(async () => (await shown()).length).toBe(1);
  await accounts().getByText('Um').click();
  await expect.poll(async () => (await shown()).length).toBe(4);

  await win.getByRole('button', { name: 'Ampliar Dois' }).click();
  await expect.poll(async () => (await shown()).map((v) => v.zoom)).toEqual([1]);
  await win.getByRole('button', { name: 'Voltar à grade' }).click();
  await expect.poll(async () => (await shown()).length).toBe(4);
});

test('o botão + cria uma sessão sem sair da tela', async () => {
  await addGame();
  await newSession('Principal');
  await win.getByRole('button', { name: 'Adicionar sessão' }).click();
  await win.getByRole('dialog').getByRole('button', { name: 'Teste' }).click();
  await win.getByLabel('Nome da nova sessão (opcional)').fill('Segunda');
  await win.getByRole('button', { name: 'Nova sessão' }).click();
  await expect.poll(async () => (await shown()).length).toBe(2);
});

const closeWindow = () =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close());
const windowVisible = () =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isVisible() ?? false);

test('fechar a janela vai para a bandeja e as sessões continuam rodando', async () => {
  await addGame();
  await newSession('Principal');
  const id = await idOf('Principal');
  await inGame(id, 'window.ticks = 0; setInterval(() => window.ticks++, 100); true');

  await closeWindow();
  await expect.poll(windowVisible).toBe(false);
  const before = await inGame<number>(id, 'window.ticks');
  await new Promise((resolve) => setTimeout(resolve, 1500));
  // Escondido, o temporizador segue no ritmo normal (cerca de 15 ticks).
  expect((await inGame<number>(id, 'window.ticks')) - before).toBeGreaterThan(8);
  await expectStatuses(['ready']);

  // Abrir o app de novo traz a mesma janela de volta.
  await app.evaluate(({ app }) => void app.emit('second-instance'));
  await expect.poll(windowVisible).toBe(true);
});

test('Encerrar sai de verdade mesmo com a bandeja ativa, e as sessões voltam', async () => {
  await addGame();
  await newSession('Principal');
  const id = await idOf('Principal');
  await inGame(id, WRITE('ana'));
  await closeWindow();
  await expect.poll(windowVisible).toBe(false);

  const exited = new Promise<number | null>((resolve) => app.process().once('exit', resolve));
  await win.evaluate(() => (globalThis as unknown as { ccg: { quit(): void } }).ccg.quit());
  expect(await exited).toBe(0);

  await launch();
  await expectStatuses(['ready']);
  expect(await inGame(id, READ)).toEqual(saved('ana'));
});

const crash = (id: string) =>
  app.evaluate(({ webContents }, sessionId) => {
    webContents
      .getAllWebContents()
      .find((wc) => wc.session.storagePath?.endsWith(`session-${sessionId}`))!
      .forcefullyCrashRenderer();
  }, id);

test('uma sessão que trava volta sozinha, com o login, e o fato fica registrado', async () => {
  await addGame();
  await newSession('Principal');
  const id = await idOf('Principal');
  await inGame(id, WRITE('ana'));
  await crash(id);
  await expect(win.getByRole('alert')).toContainText('Nova tentativa automática em 3 s');
  await expect(win.getByRole('status')).toHaveText('Aberta', { timeout: 15_000 });
  expect(await inGame(id, READ)).toEqual(saved('ana'));

  const log = readFileSync(join(userData, 'logs', 'ccglauncher.log'), 'utf8');
  expect(log).toContain(`sessao ${id}: A sessão parou de funcionar`);
  expect(log).not.toContain('Principal');
});

test('quando o jogo volta ao ar, a sessão carrega sozinha', async () => {
  // Reserva uma porta livre e a solta: o "site" começa fora do ar.
  const late = createServer((_req, res) => res.end('<title>Voltou</title>'));
  await new Promise<void>((resolve) => late.listen(0, '127.0.0.1', resolve));
  const { port } = late.address() as AddressInfo;
  await new Promise((resolve) => late.close(resolve));

  await addGame(`http://127.0.0.1:${port}/`);
  await win.getByRole('button', { name: 'Abrir Teste' }).click();
  await win.getByRole('button', { name: 'Nova sessão' }).click();
  await expect(win.getByRole('alert')).toContainText('Nova tentativa automática');

  await new Promise<void>((resolve) => late.listen(port, '127.0.0.1', resolve));
  await expect(win.getByRole('status')).toHaveText('Aberta', { timeout: 25_000 });
  late.closeAllConnections();
  late.close();
});

test('com a recuperação desligada, a sessão espera o usuário', async () => {
  await chooseOnStart('Só quando eu pedir');
  await win.getByRole('button', { name: 'Biblioteca' }).click();
  await addGame();
  await newSession('Principal');
  await crash(await idOf('Principal'));
  await expect(win.getByRole('status')).toHaveText('Travou');
  await new Promise((resolve) => setTimeout(resolve, 5000));
  await expect(win.getByRole('status')).toHaveText('Travou');
  await expect(win.getByRole('alert')).not.toContainText('automática');
});

test('mostra a memória do app e de cada sessão', async () => {
  await addGame();
  await newSession('Principal');
  await expect(win.getByTestId('memory-total')).toContainText(/[1-9][0-9]+ MB/);
  await expect(win.getByRole('article', { name: 'Principal' })).toContainText(/[1-9][0-9]* MB/, {
    timeout: 10_000,
  });
});

test('o IndexedDB também é separado por sessão', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  const create = `new Promise((ok) => { const r = indexedDB.open('save'); r.onsuccess = () => { r.result.close(); ok(true); }; })`;
  const names = `indexedDB.databases().then((list) => list.map((d) => d.name))`;
  await inGame(await idOf('Principal'), create);
  expect(await inGame(await idOf('Principal'), names)).toEqual(['save']);
  expect(await inGame(await idOf('Reserva'), names)).toEqual([]);
});

const PERMISSION = `Notification.requestPermission()`;

test('notificações do jogo são permitidas ou negadas conforme a escolha por jogo', async () => {
  await addGame();
  await newSession('Principal');
  const id = await idOf('Principal');
  expect(await inGame(id, PERMISSION)).toBe('granted');

  await win.getByRole('button', { name: 'Biblioteca' }).click();
  await win.getByRole('button', { name: 'Editar Teste' }).click();
  await win.getByLabel('Permitir notificações deste jogo').uncheck();
  await win.getByRole('button', { name: 'Salvar' }).click();
  await expect(win.getByRole('dialog')).toHaveCount(0);
  // Vale na hora, sem reabrir a sessão.
  expect(await inGame(id, PERMISSION)).toBe('denied');
  // Câmera continua negada em qualquer caso.
  expect(
    await inGame(id, `navigator.permissions.query({ name: 'camera' }).then((p) => p.state)`),
  ).toBe('denied');
});

test('o app só pede atenção quando a sessão não vai se recuperar sozinha', async () => {
  const log = () => readFileSync(join(userData, 'logs', 'ccglauncher.log'), 'utf8');
  await addGame();
  await newSession('Principal');
  const id = await idOf('Principal');
  await crash(id);
  await expect(win.getByRole('alert')).toContainText('Nova tentativa automática');
  await expect(win.getByRole('status')).toHaveText('Aberta', { timeout: 15_000 });
  expect(log()).not.toContain('avisando o usuario');

  await chooseOnStart('Só quando eu pedir');
  await crash(id);
  await expect.poll(log).toContain(`sessao ${id}: avisando o usuario`);
});

test('clicar numa notificação leva até a sessão', async () => {
  await addGame();
  await newSession('Principal');
  const id = await idOf('Principal');
  await win.getByRole('button', { name: 'Biblioteca' }).click();
  // O clique no aviso do Windows não é automatizável: enviamos o mesmo pedido que ele envia.
  await app.evaluate(({ BrowserWindow }, sessionId) => {
    BrowserWindow.getAllWindows()[0]!.webContents.send('sessions:reveal', sessionId);
  }, id);
  await expect(win.getByRole('article', { name: 'Principal' })).toBeVisible();
});

const asked = () => app.evaluate(() => (globalThis as unknown as { asked: number }).asked);

test('as abas ficam no topo sem passar por baixo dos botões da janela', async () => {
  await addGame();
  await newSession('Principal');
  // Texto, porque os testes são verificados sem os tipos do DOM.
  const layout = await win.evaluate<{
    visible: boolean;
    free: number;
    lastRight: number;
    barTop: number;
  }>(`(() => {
    const overlay = navigator.windowControlsOverlay;
    const bar = document.querySelector('.topbar');
    return {
      visible: overlay.visible,
      free: overlay.getTitlebarAreaRect().right,
      lastRight: bar.lastElementChild.getBoundingClientRect().right,
      barTop: bar.getBoundingClientRect().top,
    };
  })()`);
  expect(layout.visible).toBe(true);
  expect(layout.barTop).toBe(0);
  expect(layout.lastRight).toBeLessThanOrEqual(layout.free);
});

test('o modo de memória é salvo, pede reinício e vale na próxima abertura', async () => {
  const jsFlags = () => app.evaluate(({ app }) => app.commandLine.getSwitchValue('js-flags'));
  const compositing = () =>
    app.evaluate(({ app }) => app.getGPUFeatureStatus().gpu_compositing as string);
  expect(await jsFlags()).toBe('--optimize-for-size');

  await win.getByRole('button', { name: 'Configurações' }).click();
  await win.getByRole('button', { name: 'Memória', exact: true }).click();
  await win.getByLabel('Economia máxima').click();
  await expect(win.getByLabel('Economia máxima')).toBeChecked();
  await app.evaluate(({ app }) => {
    const g = globalThis as unknown as { relaunched: number };
    g.relaunched = 0;
    app.relaunch = () => void g.relaunched++;
    app.quit = () => {};
  });
  await win.getByRole('button', { name: 'Reiniciar agora' }).click();
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { relaunched: number }).relaunched))
    .toBe(1);

  await app.evaluate(({ app }) => app.exit(0));
  await launch();
  await expect.poll(compositing).toContain('disabled');
  await win.getByRole('button', { name: 'Configurações' }).click();
  await win.getByRole('button', { name: 'Memória', exact: true }).click();
  await win.getByLabel('Desempenho').click();
  await expect(win.getByRole('button', { name: 'Reiniciar agora' })).toBeVisible();
  await restart();
  expect(await jsFlags()).toBe('');
});

test('uma versão nova vira um botão no topo, em qualquer tela', async () => {
  const button = win.getByRole('button', { name: 'Baixar a versão 9.9.9' });
  await expect(button).toHaveCount(0);
  await app.evaluate(({ shell }) => {
    const g = globalThis as unknown as { opened: string[] };
    g.opened = [];
    shell.openExternal = async (url: string) => void g.opened.push(url);
  });
  // Fora de uma instalação não há download de verdade: enviamos o aviso que o main enviaria.
  const announce = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.webContents.send('updates:changed', {
        mode: 'manual',
        status: 'available',
        version: '9.9.9',
        percent: 0,
      }),
    );
  await expect
    .poll(async () => {
      await announce();
      return button.count();
    })
    .toBe(1);
  await addGame();
  await newSession('Principal');
  await expect(button).toBeVisible();
  await button.click();
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
    .toEqual(['https://github.com/feklord/ccgLauncher/releases/latest']);
});

const accounts = () => win.getByRole('list', { name: 'Contas de Teste' });
const tabList = () => win.getByRole('list', { name: 'Lista de sessões' });
const tabNames = () => tabList().locator('.tab > span:not([class])').allInnerTexts();
const current = () => tabList().locator('.tab[aria-current="true"]');

test('o × da aba fecha a sessão sem excluir, e arrastar muda a ordem de forma permanente', async () => {
  await addGame();
  await newSession('Um');
  await newSession('Dois');
  await win.getByRole('button', { name: 'Ver uma' }).click();
  await win.getByRole('button', { name: 'Fechar aba Dois' }).click();
  await expectStatuses(['ready', 'closed']);
  await expect(current()).toContainText('Um');
  await expect(win.getByRole('button', { name: 'Fechar aba Dois' })).toHaveCount(0);

  await tabList().locator('li').nth(1).dragTo(tabList().locator('li').nth(0));
  await expect.poll(tabNames).toEqual(['Dois', 'Um']);
  await restart();
  await win.getByRole('button', { name: 'Sessões' }).click();
  await expect.poll(tabNames).toEqual(['Dois', 'Um']);
});

test('os atalhos de aba funcionam mesmo com o teclado dentro do jogo', async () => {
  await addGame();
  await newSession('Um');
  await newSession('Dois');
  const game = await idOf('Dois');
  await win.getByRole('button', { name: 'Ver uma' }).click();
  // Tecla de verdade, entregue à página do jogo.
  const press = (keyCode: string) =>
    app.evaluate(
      ({ webContents }, [id, code]) => {
        const target = webContents
          .getAllWebContents()
          .find((wc) => wc.session.storagePath?.endsWith(`session-${id}`))!;
        target.sendInputEvent({ type: 'keyDown', keyCode: code!, modifiers: ['control'] });
      },
      [game, keyCode],
    );
  await expect(current()).toContainText('Dois');
  await press('1');
  await expect(current()).toContainText('Um');
  await press('Tab');
  await expect(current()).toContainText('Dois');
  await press('W');
  await expectStatuses(['ready', 'closed']);
  await expect(current()).toContainText('Um');
});

test('sessão minimizada hiberna no prazo; as visíveis continuam rodando', async () => {
  // Relógio controlado pelo teste: não esperamos 15 minutos de verdade.
  await win.clock.install();
  await win.reload();
  await addGame();
  await newSession('Fica');
  await newSession('Dorme');
  await win.getByRole('button', { name: 'Configurações' }).click();
  await win.getByRole('button', { name: 'Memória', exact: true }).click();
  await win.getByLabel('Depois de 15 minutos').click();
  await expect(win.getByLabel('Depois de 15 minutos')).toBeChecked();
  await win.getByRole('button', { name: 'Sessões' }).click();
  await win.getByRole('button', { name: 'Minimizar Dorme' }).click();
  await win.clock.fastForward('10:00');
  await expectStatuses(['ready', 'ready']);
  await win.clock.fastForward('06:00');
  await expectStatuses(['ready', 'closed']);
});

test('a cor escolhida vale na hora, inclusive na janela, e continua depois de recarregar', async () => {
  const accent = () =>
    win.evaluate<string>(`getComputedStyle(document.documentElement).getPropertyValue('--accent')`);
  const background = () =>
    app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getBackgroundColor());
  await win.getByRole('button', { name: 'Configurações' }).click();
  await win.getByRole('button', { name: 'Aparência' }).click();
  await win.getByText('Azul', { exact: true }).click();
  await expect.poll(accent).toBe(paletteOf('azul').accent);
  await expect.poll(async () => (await background()).toLowerCase()).toBe(paletteOf('azul').bg);
  await win.reload();
  await expect.poll(accent).toBe(paletteOf('azul').accent);
});

test('um grupo abre as sessões dele e minimiza as outras', async () => {
  await addGame();
  await newSession('Um');
  await newSession('Dois');
  await newSession('Tres');
  await win.getByRole('button', { name: 'Grupos' }).click();
  await win.getByRole('checkbox', { name: /Tres/ }).uncheck();
  await win.getByLabel('Nome do grupo').fill('Dupla');
  await win.getByRole('button', { name: 'Salvar grupo' }).click();
  await expect(win.getByRole('button', { name: 'Abrir grupo Dupla' })).toBeVisible();
  await win.getByRole('button', { name: 'Fechar', exact: true }).click();
  for (const name of ['Um', 'Dois']) {
    await win.evaluate<void>(`window.ccg.sessions.close('${await idOf(name)}')`);
  }
  await win.getByRole('button', { name: 'Grupos' }).click();
  await win.getByRole('button', { name: 'Abrir grupo Dupla' }).click();
  await expectStatuses(['ready', 'ready', 'ready']);
  await expect(win.getByRole('button', { name: 'Minimizar Um' })).toBeVisible();
  await expect(win.getByRole('button', { name: 'Minimizar Dois' })).toBeVisible();
  await expect(win.getByRole('button', { name: 'Minimizar Tres' })).toHaveCount(0);
});

test('o guia acompanha os primeiros passos e o backup volta numa instalação nova', async () => {
  const step = (name: string) => win.getByRole('listitem').filter({ hasText: name });
  await expect(step('Adicione um jogo')).toHaveAttribute('aria-current', 'step');
  await addGame();
  await expect(step('Abra uma sessão')).toHaveAttribute('aria-current', 'step');
  await newSession('Guardada');
  await win.getByRole('button', { name: 'Biblioteca' }).click();
  await expect(win.getByRole('heading', { name: 'Primeiros passos' })).toHaveCount(0);

  const file = join(tmpdir(), `ccg-copia-${Date.now()}.json`);
  // Os diálogos de arquivo são nativos: o teste responde por eles.
  const answer = () =>
    app.evaluate(({ dialog }, path) => {
      dialog.showSaveDialog = (async () => ({ canceled: false, filePath: path })) as never;
      dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [path] })) as never;
    }, file);
  const backupSection = async () => {
    await win.getByRole('button', { name: 'Configurações' }).click();
    await win.getByRole('button', { name: 'Backup', exact: true }).click();
  };
  await answer();
  await backupSection();
  await win.getByRole('button', { name: 'Salvar backup' }).click();
  await expect(win.getByText('Backup salvo.')).toBeVisible();
  expect(readFileSync(file, 'utf8')).toContain('Guardada');

  // Instalação nova: outra pasta de dados.
  await app.close();
  rmSync(userData, { recursive: true, force: true });
  userData = mkdtempSync(join(tmpdir(), 'ccg-e2e-'));
  await launch();
  await answer();
  await backupSection();
  await win.getByRole('button', { name: 'Restaurar backup' }).click();
  await expect(win.getByText('1 jogo(s), 1 sessão(ões)')).toBeVisible();
  await expectStatuses(['closed']);
  await win.getByRole('button', { name: 'Biblioteca' }).click();
  await expect(win.getByRole('button', { name: 'Abrir Teste' })).toBeVisible();
  rmSync(file, { force: true });
});

test('em janela estreita os nomes das abas continuam legíveis e clicáveis', async () => {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(900, 600));
  await addGame();
  const names = ['Um', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete'];
  for (const name of names) await newSession(name);
  await win.getByRole('button', { name: 'Ver uma' }).click();
  const widths = await win.evaluate<number[]>(
    `[...document.querySelectorAll('.tab > span:not([class])')].map((e) => e.getBoundingClientRect().width)`,
  );
  expect(widths).toHaveLength(names.length);
  for (const width of widths) expect(width).toBeGreaterThanOrEqual(18);
  const tabs = win.getByRole('list', { name: 'Lista de sessões' });
  for (const name of ['Um', 'Sete', 'Dois']) {
    await tabs.getByText(name).click();
    await expect(tabs.locator('[aria-current="true"]')).toContainText(name);
  }
});

test('o X pergunta só na primeira vez', async () => {
  await closeWindow();
  await expect.poll(windowVisible).toBe(false);
  expect(await asked()).toBe(1);
  await app.evaluate(({ app }) => void app.emit('second-instance'));
  await expect.poll(windowVisible).toBe(true);
  await closeWindow();
  await expect.poll(windowVisible).toBe(false);
  expect(await asked()).toBe(1);
});

test('o zoom é por sessão e é lembrado', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  await win.getByRole('button', { name: 'Ver uma' }).click();
  await win.getByRole('button', { name: 'Aumentar zoom de Reserva' }).click();
  await win.getByRole('button', { name: 'Aumentar zoom de Reserva' }).click();
  await expect.poll(async () => (await shown()).map((v) => v.zoom)).toEqual([1.2]);

  await restart();
  await expect.poll(async () => (await snapshot()).sessions.map((s) => s.zoom)).toEqual([1, 1.2]);
  await expect.poll(async () => (await shown()).map((v) => v.zoom)).toEqual([1.2]);
  await win.getByRole('button', { name: 'Zoom padrão de Reserva' }).click();
  await expect.poll(async () => (await shown()).map((v) => v.zoom)).toEqual([1]);
});

test('limpar o cache mantém o login; apagar tudo sai da conta só daquela sessão', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  const a = await idOf('Principal');
  const b = await idOf('Reserva');
  await inGame(a, WRITE('ana'));
  await inGame(b, WRITE('bia'));
  const clear = async (button: string) => {
    await win.getByRole('button', { name: 'Limpar dados de Reserva' }).click();
    await win.getByRole('button', { name: button }).click();
    await expect(win.getByRole('status')).toHaveText('Aberta');
  };

  await clear('Limpar o cache');
  await expect.poll(() => inGame(b, READ)).toEqual(saved('bia'));
  await clear('Apagar tudo e sair da conta');
  await expect.poll(() => inGame(b, READ)).toEqual(EMPTY);
  expect(await inGame(a, READ)).toEqual(saved('ana'));
});

test('a grade pode mostrar duas sessões por tela', async () => {
  await addGame();
  for (const name of ['Um', 'Dois', 'Três']) await newSession(name);
  await expect.poll(async () => (await shown()).length).toBe(3);
  await win.getByLabel('Sessões por tela').selectOption('2');
  // A terceira está selecionada: fica sozinha na segunda página.
  await expect.poll(async () => (await shown()).length).toBe(1);
  await accounts().getByText('Um').click();
  await expect.poll(async () => (await shown()).length).toBe(2);
});

test('o atalho do jogo na barra cria a primeira sessão e depois volta a ela', async () => {
  await addGame();
  await win.getByRole('button', { name: 'Jogar Teste' }).click();
  await win.getByRole('button', { name: 'Nova sessão' }).click();
  await expect(win.getByRole('status')).toHaveText('Aberta');
  await win.getByRole('button', { name: 'Biblioteca' }).click();
  await win.getByRole('button', { name: 'Jogar Teste' }).click();
  await expect(win.getByRole('status')).toHaveText('Aberta');
  await expect(win.getByRole('dialog')).toHaveCount(0);
});

test('minimizar tira da grade sem parar a sessão, e a aba traz de volta', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  const id = await idOf('Reserva');
  await inGame(id, 'window.ticks = 0; setInterval(() => window.ticks++, 100); true');

  await win.getByRole('button', { name: 'Minimizar Reserva' }).click();
  await expect.poll(async () => (await shown()).length).toBe(1);
  await new Promise((resolve) => setTimeout(resolve, 1000));
  expect(await inGame<number>(id, 'window.ticks')).toBeGreaterThan(5);

  await win.getByRole('button', { name: 'Minimizar Principal' }).click();
  await expect.poll(async () => (await shown()).length).toBe(0);
  await expect(win.getByText('Todas as sessões estão minimizadas')).toBeVisible();
  await accounts().getByText('Reserva').click();
  await expect.poll(async () => (await shown()).length).toBe(1);
});

test('o ícone do site vira o ícone do jogo, sem substituir um já escolhido', async () => {
  // PNG 64x64 gerado pelo próprio Electron.
  const png = await app.evaluate(({ nativeImage }) =>
    nativeImage
      .createFromBitmap(Buffer.alloc(64 * 64 * 4, 180), { width: 64, height: 64 })
      .toPNG()
      .toString('base64'),
  );
  const site = createServer((req, res) => {
    if (req.url === '/icone.png') {
      res.setHeader('content-type', 'image/png');
      res.end(Buffer.from(png, 'base64'));
      return;
    }
    res.setHeader('content-type', 'text/html');
    res.end('<!doctype html><link rel="icon" href="/icone.png"><title>Com ícone</title>');
  });
  await new Promise<void>((resolve) => site.listen(0, '127.0.0.1', resolve));

  await addGame(`http://127.0.0.1:${(site.address() as AddressInfo).port}/`);
  await newSession('Principal');
  const dock = win.getByRole('button', { name: 'Jogar Teste' }).locator('img');
  await expect(dock).toHaveAttribute('src', /^data:image\/png;base64,/);
  const first = await dock.getAttribute('src');

  await restart();
  await expect(win.getByRole('button', { name: 'Jogar Teste' }).locator('img')).toHaveAttribute(
    'src',
    first!,
  );
  site.closeAllConnections();
  site.close();
});

/** Quais páginas de jogo estão sem som, pelo id da sessão. */
const isMuted = (id: string) =>
  app.evaluate(({ webContents }, sessionId) => {
    return webContents
      .getAllWebContents()
      .find((wc) => wc.session.storagePath?.endsWith(`session-${sessionId}`))!
      .isAudioMuted();
  }, id);

test('silenciar vale por sessão, é lembrado, e há um botão para todas', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  const a = await idOf('Principal');
  const b = await idOf('Reserva');

  await win.getByRole('button', { name: 'Silenciar Reserva' }).click();
  await expect.poll(() => isMuted(b)).toBe(true);
  expect(await isMuted(a)).toBe(false);

  await restart();
  await expectStatuses(['ready', 'ready']);
  expect(await isMuted(b)).toBe(true);
  expect(await isMuted(a)).toBe(false);

  await win.getByRole('button', { name: 'Silenciar todas' }).click();
  await expect.poll(() => isMuted(a)).toBe(true);
  await win.getByRole('button', { name: 'Ativar som de todas' }).click();
  await expect.poll(async () => [await isMuted(a), await isMuted(b)]).toEqual([false, false]);
});

test('o Painel mostra as contas com miniatura e volta para a escolhida', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  await win.getByRole('button', { name: 'Painel', exact: true }).click();
  const board = win.getByRole('region', { name: 'Painel de Teste' });
  await expect(board).toContainText('2/2 ligadas');
  await expect.poll(async () => (await shown()).length).toBe(0);
  await expect(board.locator('.card-shot > img:not(.game-icon)')).toHaveCount(2, {
    timeout: 25_000,
  });

  await board.getByRole('button', { name: 'Desligar todas' }).click();
  await expectStatuses(['closed', 'closed']);
  await board.getByRole('button', { name: 'Ligar todas' }).click();
  await expectStatuses(['ready', 'ready']);

  await board.getByRole('button', { name: 'Ver Principal' }).click();
  await expect(win.locator('.panel.active strong')).toHaveText('Principal');
  await expect.poll(async () => (await shown()).length).toBe(2);
});

test('o painel da conta registra a queda e avisa quando ela volta sozinha', async () => {
  await addGame();
  await newSession('Principal');
  const details = win.getByRole('complementary', { name: 'Detalhes da conta' });
  // Na janela padrão dos testes o painel começa fechado.
  await win.getByRole('button', { name: 'Detalhes da conta' }).click();
  await expect(details).toContainText('Nenhuma queda registrada.');
  await crash(await idOf('Principal'));
  await expect(details).toContainText('Caiu: a página travou');
  await expect(win.getByRole('button', { name: /voltou sozinha/ })).toBeVisible({
    timeout: 15_000,
  });
  await expect(details).toContainText(/Voltou sozinha em \d+ s/);

  await details.getByRole('button', { name: 'Desligar' }).click();
  await expectStatuses(['closed']);
  await details.getByRole('button', { name: 'Ligar' }).click();
  await expectStatuses(['ready']);

  await win.getByRole('button', { name: 'Detalhes da conta' }).click();
  await expect(details).toHaveCount(0);
});

test('a barra lateral lista as contas do jogo e cria uma nova', async () => {
  await addGame();
  await newSession('Principal');
  await win.getByRole('button', { name: 'Biblioteca' }).click();
  await win.getByRole('button', { name: 'Nova conta em Teste' }).click();
  await win.getByLabel('Nome da nova sessão (opcional)').fill('Reserva');
  await win.getByRole('button', { name: 'Nova sessão' }).click();
  await expect(accounts()).toContainText('Reserva');
  await win.getByRole('button', { name: 'Recolher contas de Teste' }).click();
  await expect(accounts()).toHaveCount(0);
});
