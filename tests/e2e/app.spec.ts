import { readFileSync } from 'node:fs';
import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let app: ElectronApplication;
let userData: string;

test.beforeEach(async () => {
  // Perfil temporário: os testes nunca tocam nos dados reais do usuário.
  userData = mkdtempSync(join(tmpdir(), 'ccg-e2e-'));
  app = await electron.launch({ args: ['.', `--user-data-dir=${userData}`] });
});

test.afterEach(async () => {
  await app.close();
  rmSync(userData, { recursive: true, force: true });
});

test('abre a janela principal com a navegação', async () => {
  const win = await app.firstWindow();
  await expect(win).toHaveTitle('ccgLauncher');
  await expect(win.getByRole('heading', { name: 'Biblioteca' })).toBeVisible();

  await win.getByRole('button', { name: 'Sessões' }).click();
  await expect(win.getByRole('heading', { name: 'Sessões' })).toBeVisible();
});

test('a ponte do preload funciona via IPC', async () => {
  const win = await app.firstWindow();
  await win.getByRole('button', { name: 'Configurações' }).click();
  await win.getByRole('button', { name: 'Sobre' }).click();
  const info = win.getByTestId('app-info');
  await expect(info).toBeVisible();
  const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
  await expect(info).toContainText(version);
});

test('o renderer não tem acesso ao Node', async () => {
  const win = await app.firstWindow();
  // Roda dentro da página; o tsconfig dos testes não inclui tipos do DOM.
  const exposed = await win.evaluate(() => {
    const g = globalThis as unknown as Record<string, unknown>;
    return {
      require: typeof g['require'],
      process: typeof g['process'],
      apiKeys: Object.keys(g['ccg'] as object),
    };
  });
  expect(exposed.require).toBe('undefined');
  expect(exposed.process).toBe('undefined');
  expect(exposed.apiKeys).toEqual([
    'getAppInfo',
    'quit',
    'restart',
    'openLogs',
    'library',
    'backup',
    'feedback',
    'settings',
    'updates',
    'sessions',
  ]);
});

test('a janela privilegiada bloqueia popups', async () => {
  const win = await app.firstWindow();
  const opened = await win.evaluate(() => {
    const g = globalThis as unknown as { open(url: string): unknown };
    // about:blank: não é http(s), então nem vai para o navegador externo.
    return g.open('about:blank') !== null;
  });
  expect(opened).toBe(false);
  expect(app.windows()).toHaveLength(1);
});
