import { expect, test } from '@playwright/test';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { updateLinuxEntry, updateWindowsShortcuts } from '../../src/main/shortcut-icons';

let folder: string;
test.beforeEach(() => (folder = mkdtempSync(join(tmpdir(), 'ccg-link-'))));
test.afterEach(() => rmSync(folder, { recursive: true, force: true }));

test('só os atalhos do próprio app trocam de ícone', () => {
  for (const name of ['nosso.lnk', 'outro.lnk', 'nota.txt']) writeFileSync(join(folder, name), '');
  const state: Record<string, { target: string; icon?: string }> = {
    'nosso.lnk': { target: 'C:\\App\\ccgLauncher.exe' },
    'outro.lnk': { target: 'C:\\Outro\\jogo.exe' },
  };
  const written: string[] = [];
  const links = {
    readShortcutLink: (path: string) => ({ ...state[path.split(/[\\/]/).at(-1)!]! }),
    writeShortcutLink: (
      path: string,
      _op: 'update',
      details: { target: string; icon?: string },
    ) => {
      written.push(path);
      state[path.split(/[\\/]/).at(-1)!] = details;
      return true;
    },
  };
  const run = () =>
    updateWindowsShortcuts(
      links,
      [folder, join(folder, 'nao-existe')],
      'c:\\app\\ccglauncher.exe',
      'azul.ico',
      'app.azul',
    );
  expect(run()).toBe(1);
  expect(run()).toBe(0);
  expect(written).toEqual([join(folder, 'nosso.lnk')]);
});

test('no Linux cria e desfaz a cópia do atalho sem apagar a de quem personalizou', () => {
  const packaged = join(folder, 'pacote.desktop');
  const user = join(folder, 'usuario');
  const target = join(user, 'ccg.desktop');
  writeFileSync(packaged, '[Desktop Entry]\nName=ccgLauncher\nIcon=ccglauncher\n');
  updateLinuxEntry(packaged, user, 'ccg.desktop', '/opt/azul.png');
  expect(readFileSync(target, 'utf8')).toContain('Icon=/opt/azul.png');
  updateLinuxEntry(packaged, user, 'ccg.desktop', null);
  expect(existsSync(target)).toBe(false);
  writeFileSync(target, '[Desktop Entry]\nIcon=meu\n');
  updateLinuxEntry(packaged, user, 'ccg.desktop', null);
  expect(readFileSync(target, 'utf8')).toContain('Icon=meu');
});
