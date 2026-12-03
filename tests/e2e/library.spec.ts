import { test, expect, _electron as electron, type ElectronApplication } from '@playwright/test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let app: ElectronApplication;
let userData: string;

const launch = () => electron.launch({ args: ['.', `--user-data-dir=${userData}`] });

test.beforeEach(async () => {
  userData = mkdtempSync(join(tmpdir(), 'ccg-e2e-'));
  app = await launch();
});

test.afterEach(async () => {
  await app.close();
  rmSync(userData, { recursive: true, force: true });
});

test('cadastra, edita, mantém após reiniciar e remove um jogo', async () => {
  let win = await app.firstWindow();
  await win.getByRole('button', { name: 'Adicionar jogo' }).click();
  await win.getByLabel('Nome').fill('PokeIdle');
  await win.getByLabel('Endereço (URL)').fill('pokeidle.io/app');
  await win.getByRole('button', { name: 'Salvar' }).click();
  await expect(win.getByRole('listitem')).toContainText('https://pokeidle.io/app');

  await win.getByRole('button', { name: 'Editar PokeIdle' }).click();
  await win.getByLabel('Nome').fill('PokeIdle 2');
  await win.getByRole('button', { name: 'Salvar' }).click();
  await expect(win.getByRole('listitem')).toContainText('PokeIdle 2');

  await app.close();
  app = await launch();
  win = await app.firstWindow();
  await expect(win.getByRole('listitem')).toContainText('PokeIdle 2');

  await win.getByRole('button', { name: 'Remover PokeIdle 2' }).click();
  await win.getByRole('dialog').getByRole('button', { name: 'Remover' }).click();
  await expect(win.getByText('Nenhum jogo cadastrado ainda.')).toBeVisible();
});

test('mostra erro claro para endereço inválido e não salva', async () => {
  const win = await app.firstWindow();
  await win.getByRole('button', { name: 'Adicionar jogo' }).click();
  await win.getByLabel('Nome').fill('Ruim');
  await win.getByLabel('Endereço (URL)').fill('javascript:alert(1)');
  await win.getByRole('button', { name: 'Salvar' }).click();
  await expect(win.getByText('Use um endereço que comece com https://')).toBeVisible();
  await win.getByRole('button', { name: 'Cancelar' }).click();
  await expect(win.getByText('Nenhum jogo cadastrado ainda.')).toBeVisible();
});

test('escolhe um ícone a partir de um arquivo', async () => {
  const png = join(userData, 'icone.png');
  // Gera um PNG real (300x200) com o próprio Electron.
  const base64 = await app.evaluate(({ nativeImage }) =>
    nativeImage
      .createFromBitmap(Buffer.alloc(300 * 200 * 4, 200), { width: 300, height: 200 })
      .toPNG()
      .toString('base64'),
  );
  writeFileSync(png, Buffer.from(base64, 'base64'));
  // O seletor nativo não é controlável pelo teste: substituímos só ele.
  await app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = (async () => ({
      canceled: false,
      filePaths: [path],
    })) as typeof dialog.showOpenDialog;
  }, png);

  const win = await app.firstWindow();
  await win.getByRole('button', { name: 'Adicionar jogo' }).click();
  await win.getByLabel('Nome').fill('Com ícone');
  await win.getByLabel('Endereço (URL)').fill('https://jogo.com');
  await win.getByRole('button', { name: 'Escolher ícone…' }).click();
  await expect(win.getByRole('button', { name: 'Remover ícone' })).toBeVisible();
  await win.getByRole('button', { name: 'Salvar' }).click();
  await expect(win.getByRole('listitem').locator('img')).toHaveAttribute(
    'src',
    /^data:image\/png;base64,/,
  );
});

test('o atalho adiciona o PokeIdle, e a barra abre o formulário de novo jogo', async () => {
  const win = await app.firstWindow();
  await win.getByRole('button', { name: 'Adicionar PokeIdle' }).click();
  await expect(win.getByRole('listitem')).toContainText('https://pokeidle.io/app');
  await win.getByRole('button', { name: 'Sessões' }).click();
  await win.getByRole('button', { name: 'Novo jogo' }).click();
  await expect(win.getByRole('dialog', { name: 'Adicionar jogo' })).toBeVisible();
  await win.getByRole('button', { name: 'Cancelar' }).click();
  await expect(win.getByRole('dialog')).toHaveCount(0);
});
