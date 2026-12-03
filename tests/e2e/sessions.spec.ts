import {
  test,
  expect,
  _electron as electron,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SessionsSnapshot } from '../../src/shared/ipc';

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
  await win.getByLabel(label).check();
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

  await win.getByRole('button', { name: 'Fechar' }).click();
  await expect(win.getByRole('status')).toHaveText('Fechada');
  expect(await gameViews()).toBe(1);
  await win.getByRole('button', { name: 'Abrir sessão' }).click();
  await expect(win.getByRole('status')).toHaveText('Aberta');
  expect(await inGame(b, READ)).toEqual(saved('bia'));

  const folder = join(userData, 'Partitions', `session-${b}`);
  expect(existsSync(folder)).toBe(true);
  await win.getByRole('button', { name: 'Excluir', exact: true }).click();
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
  await win.getByRole('button', { name: 'Renomear' }).click();
  await win.getByLabel('Nome da sessão').fill('Novo');
  await win.getByRole('button', { name: 'Salvar' }).click();
  await expect(win.getByRole('list', { name: 'Lista de sessões' })).toContainText('Novo');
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
  expect(await inGame(id, `Notification.requestPermission().then((result) => result)`)).toBe(
    'denied',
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
  await win.getByRole('button', { name: 'Fechar' }).click();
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
  const visible = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!
        .contentView.children.filter((view) => view.getVisible())
        .map((view) => view.getBounds()),
    );
  await expect.poll(async () => (await visible()).length).toBe(1);
  const box = await win.getByTestId('game-area').boundingBox();
  expect(Math.abs((await visible())[0]!.width - box!.width)).toBeLessThanOrEqual(2);

  await win.getByRole('button', { name: 'Renomear' }).click();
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
  const exited = new Promise<number | null>((resolve) => app.process().once('exit', resolve));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close());
  expect(await exited).toBe(0);
});

test('ao iniciar, reabre as sessões abertas e mostra a última usada', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  await newSession('Fechada');
  await win.getByRole('button', { name: 'Fechar', exact: true }).click();
  await win.getByRole('list', { name: 'Lista de sessões' }).getByText('Principal').click();
  await expect(win.getByTestId('game-area')).toBeVisible();

  await restart();
  await expect(win.getByRole('heading', { name: 'Sessões' })).toBeVisible();
  await expect(win.locator('.session-toolbar strong')).toHaveText('Principal');
  await expectStatuses(['ready', 'ready', 'closed']);
});

test('a configuração permite reabrir só a última sessão, ou nenhuma', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');

  await chooseOnStart('Reabrir só a última sessão usada');
  await restart();
  await expectStatuses(['closed', 'ready']);
  await expect(win.locator('.session-toolbar strong')).toHaveText('Reserva');

  await chooseOnStart('Não reabrir nada');
  await restart();
  await expect(win.getByRole('heading', { name: 'Biblioteca' })).toBeVisible();
  await expectStatuses(['closed', 'closed']);
  expect(await gameViews()).toBe(0);
});

test('expandir o jogo recolhe os painéis, permite trocar de sessão e é lembrado', async () => {
  await addGame();
  await newSession('Principal');
  await newSession('Reserva');
  const area = () => win.getByTestId('game-area').boundingBox();
  const nativeWidth = () =>
    app.evaluate(
      ({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0]!
          .contentView.children.find((view) => view.getVisible())
          ?.getBounds().width ?? 0,
    );
  const before = (await area())!;

  await win.getByRole('button', { name: 'Expandir jogo' }).click();
  await expect(win.getByRole('navigation')).toBeHidden();
  await expect(win.getByRole('list', { name: 'Lista de sessões' })).toBeHidden();
  const after = (await area())!;
  expect(after.width).toBeGreaterThan(before.width + 300);
  expect(after.height).toBeGreaterThan(before.height);
  await expect.poll(async () => Math.abs((await nativeWidth()) - after.width)).toBeLessThan(3);

  await win.getByLabel('Trocar de sessão').selectOption({ label: 'Principal — Teste' });
  await expect(win.getByLabel('Trocar de sessão')).toHaveValue(await idOf('Principal'));

  await restart();
  await expect(win.getByRole('button', { name: 'Mostrar menu' })).toBeVisible();
  await win.getByRole('button', { name: 'Mostrar menu' }).click();
  await expect(win.getByRole('navigation')).toBeVisible();
});
