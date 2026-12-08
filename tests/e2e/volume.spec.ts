import {
  test,
  expect,
  _electron as electron,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let app: ElectronApplication;
let win: Page;
let userData: string;
let server: Server;
let gameUrl: string;

/**
 * Jogo falso que usa os dois tipos de som já no primeiro script. O oscilador nunca é iniciado: o
 * teste não faz barulho.
 */
const GAME = `<!doctype html><title>Jogo com som</title><body><script>
  window.gains = [];
  const createGain = BaseAudioContext.prototype.createGain;
  BaseAudioContext.prototype.createGain = function () {
    const gain = createGain.call(this);
    gains.push(gain);
    return gain;
  };
  window.context = new AudioContext();
  const tone = context.createOscillator();
  tone.connect(context.destination);
  tone.disconnect(context.destination);
  tone.connect(context.destination);
  window.sound = new Audio();
  sound.volume = 0.8;
  // O volume que o navegador usa de verdade, lido por um quadro sem o controle.
  window.real = () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const proto = frame.contentWindow.HTMLMediaElement.prototype;
    const value = Object.getOwnPropertyDescriptor(proto, 'volume').get.call(sound);
    frame.remove();
    return value;
  };
</script>`;

test.beforeAll(async () => {
  server = createServer((_req, res) => {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(GAME);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  gameUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});

test.afterAll(() => new Promise((resolve) => server.close(resolve)));

async function launch() {
  app = await electron.launch({ args: ['.', `--user-data-dir=${userData}`] });
  const isUi = (page: Page) => page.url().startsWith('file:');
  await app.firstWindow();
  await expect.poll(() => app.windows().some(isUi)).toBe(true);
  win = app.windows().find(isUi)!;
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

async function newSession(name: string) {
  await win.getByRole('button', { name: 'Biblioteca' }).click();
  await win.getByRole('button', { name: 'Abrir Teste' }).click();
  await win.getByLabel('Nome da nova sessão (opcional)').fill(name);
  await win.getByRole('button', { name: 'Nova sessão' }).click();
  await expect(win.getByRole('status')).toHaveText('Aberta');
}

/** O que a página de cada sessão enxerga e o que realmente toca, na ordem de criação. */
const levels = () =>
  app.evaluate(async ({ webContents }) => {
    const games = webContents
      .getAllWebContents()
      .filter((wc) => wc.getURL().startsWith('http://127.0.0.1'))
      .sort((a, b) => a.id - b.id);
    const code = `({
      hooked: Boolean(window[Symbol.for('ccg.volume')]),
      page: window.sound?.volume,
      real: window.real && Math.round(real() * 100) / 100,
      webAudio: window.gains?.[0] ? Math.round(gains[0].gain.value * 100) / 100 : null,
    })`;
    return Promise.all(games.map((wc) => wc.executeJavaScript(code)));
  });

const untouched = { hooked: false, page: 0.8, real: 0.8, webAudio: null };

test('o volume vale só para a sessão escolhida, muda na hora e é lembrado', async () => {
  await win.getByRole('button', { name: 'Adicionar jogo' }).click();
  await win.getByLabel('Nome').fill('Teste');
  await win.getByLabel('Endereço (URL)').fill(gameUrl);
  await win.getByRole('button', { name: 'Salvar' }).click();
  await newSession('Um');
  await newSession('Dois');
  await expect.poll(levels).toEqual([untouched, untouched]);

  const slider = win.getByRole('slider', { name: 'Volume de Dois' });
  await slider.fill('40');
  // A página já estava carregada: o app avisa que precisa recarregar.
  const reload = win.getByRole('button', { name: 'Recarregar para valer o volume de Dois' });
  await reload.click();
  const lowered = { hooked: true, page: 0.8, real: 0.32, webAudio: 0.4 };
  await expect.poll(levels).toEqual([untouched, lowered]);
  await expect(reload).toHaveCount(0);

  await slider.fill('20');
  await expect
    .poll(levels)
    .toEqual([untouched, { hooked: true, page: 0.8, real: 0.16, webAudio: 0.2 }]);
  await slider.fill('100');
  await expect
    .poll(levels)
    .toEqual([untouched, { hooked: true, page: 0.8, real: 0.8, webAudio: 1 }]);
  await slider.fill('40');

  await app.close();
  await launch();
  // Reaberta já no volume salvo, sem precisar recarregar.
  await expect.poll(levels).toEqual([untouched, lowered]);
});
