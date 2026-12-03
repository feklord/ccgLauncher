import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  bundlePath,
  download,
  macAsset,
  removeLeftovers,
  replaceBlocker,
  swapBundle,
} from '../../src/main/mac-install';
import { installPacman, manualCommand, type Runner } from '../../src/main/pacman-install';
import { tabShortcut } from '../../src/shared/tabs';
import { updateMode } from '../../src/shared/update';

let dir: string;
test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ccg-install-'));
});
test.afterEach(() => rmSync(dir, { recursive: true, force: true }));

const app = (folder: string, version: string) => {
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'versao'), version);
};
const versionOf = (folder: string) => readFileSync(join(folder, 'versao'), 'utf8');

test('Arch e macOS instalam com um clique; outros pacotes só avisam', () => {
  expect(updateMode('darwin', true, false)).toBe('click');
  expect(updateMode('darwin', false, false)).toBe('off');
  expect(updateMode('linux', true, false, 'pacman')).toBe('click');
  expect(updateMode('linux', true, false, 'deb')).toBe('manual');
  expect(updateMode('linux', true, true, 'pacman')).toBe('auto');
});

test('o pacman é chamado sem sincronizar a lista de pacotes', async () => {
  const calls: string[][] = [];
  const answer =
    (code: number): Runner =>
    (command, args, done) => {
      calls.push([command, ...args]);
      done(code, '');
    };
  const file = '/home/ana/.cache/ccglauncher-updater/pending/ccgLauncher-9.0.0-x64.pacman';
  expect((await installPacman(file, answer(0))).result).toBe('installed');
  expect((await installPacman(file, answer(126))).result).toBe('cancelled');
  expect((await installPacman(file, answer(1))).result).toBe('failed');
  expect(calls).toHaveLength(3);
  expect(calls[0]).toEqual([
    'pkexec',
    '--disable-internal-agent',
    '/usr/bin/pacman',
    '-U',
    '--noconfirm',
    file,
  ]);
  expect((await installPacman('--config=x.pacman', answer(0))).result).toBe('failed');
  expect(calls).toHaveLength(3);
  expect(manualCommand("/tmp/d'a/x.pacman")).toBe(`sudo pacman -U '/tmp/d'\\''a/x.pacman'`);
});

test('no Mac só é escolhido o arquivo do processador, com nome esperado', () => {
  const files = [
    { url: 'ccgLauncher-9.0.0-x64.zip', sha512: 'a' },
    { url: 'ccgLauncher-9.0.0-arm64.zip', sha512: 'b' },
    { url: 'ccgLauncher-9.0.0-arm64.dmg', sha512: 'c' },
  ];
  expect(macAsset(files, 'arm64')?.sha512).toBe('b');
  expect(macAsset(files, 'x64')?.sha512).toBe('a');
  expect(macAsset([{ url: '../ccgLauncher-9.0.0-x64.zip', sha512: 'a' }], 'x64')).toBeNull();
});

test('um download que não confere é descartado', async () => {
  const content = 'conteudo da versao nova';
  const sha512 = createHash('sha512').update(content).digest('base64');
  const target = join(dir, 'updates', 'novo.zip');
  let fetched = 0;
  const fetcher = (body: string) => async () => {
    fetched++;
    return new Response(body);
  };
  const expected = { url: 'novo.zip', sha512, size: content.length };

  await expect(download('x', target, expected, fetcher('adulterado'))).rejects.toThrow(
    'não confere',
  );
  expect(readdirSync(join(dir, 'updates'))).toEqual([]);

  const progress: number[] = [];
  await download('x', target, expected, fetcher(content), (percent) => progress.push(percent));
  expect(readFileSync(target, 'utf8')).toBe(content);
  expect(progress.at(-1)).toBe(100);
  // O que já está certo não é baixado de novo.
  await download('x', target, expected, fetcher(content));
  expect(fetched).toBe(2);
});

test('a troca do app no Mac é desfeita quando falha, e as sobras são apagadas', async () => {
  const bundle = join(dir, 'ccgLauncher.app');
  app(bundle, 'antiga');
  await expect(swapBundle('novo.zip', bundle, async () => {})).rejects.toThrow();
  expect(versionOf(bundle)).toBe('antiga');
  expect(readdirSync(dir)).toEqual(['ccgLauncher.app']);

  await swapBundle('novo.zip', bundle, async (_zip, folder) => {
    app(join(folder, 'ccgLauncher.app'), 'nova');
  });
  expect(versionOf(bundle)).toBe('nova');
  await removeLeftovers(bundle);
  expect(readdirSync(dir)).toEqual(['ccgLauncher.app']);
  expect(existsSync(bundle)).toBe(true);
});

test('o app rodando de lugar provisório não é trocado', async () => {
  expect(bundlePath('/Applications/ccgLauncher.app/Contents/MacOS/ccgLauncher')).toBe(
    '/Applications/ccgLauncher.app',
  );
  expect(bundlePath('/usr/bin/ccgLauncher')).toBeNull();
  expect(await replaceBlocker('/Volumes/ccgLauncher/ccgLauncher.app')).toBe('temporary');
  expect(await replaceBlocker('/private/var/x/AppTranslocation/y/ccgLauncher.app')).toBe(
    'temporary',
  );
  const bundle = join(dir, 'ccgLauncher.app');
  app(bundle, 'antiga');
  expect(await replaceBlocker(bundle)).toBeNull();
  expect(await replaceBlocker(join(dir, 'nao-existe.app'))).toBe('readonly');
});

test('no macOS os atalhos de aba também funcionam com Command', () => {
  const key = { type: 'keyDown', key: '2', control: false, alt: false, shift: false, meta: true };
  expect(tabShortcut(key, true)).toEqual({ type: 'select', index: 1 });
  expect(tabShortcut(key)).toBeNull();
  expect(tabShortcut({ ...key, control: true, meta: false }, true)).not.toBeNull();
});
