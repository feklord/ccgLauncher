import { test, expect } from '@playwright/test';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LibraryStore } from '../../src/main/library-store';
import { checkGameUrl, validateGameInput } from '../../src/shared/library';

let dir: string;
let file: string;

test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ccg-unit-'));
  file = join(dir, 'library.json');
});

test.afterEach(() => rmSync(dir, { recursive: true, force: true }));

const input = { name: 'PokeIdle', url: 'https://pokeidle.io/app', icon: null };

test('aceita e normaliza endereços válidos', () => {
  expect(checkGameUrl('  pokeidle.io/app ')).toEqual({
    ok: true,
    url: 'https://pokeidle.io/app',
    insecure: false,
  });
  expect(checkGameUrl('localhost:3000')).toMatchObject({ ok: true });
  expect(checkGameUrl('http://jogo.com')).toMatchObject({ ok: true, insecure: true });
});

test('recusa endereços perigosos ou inválidos', () => {
  for (const url of [
    '',
    'javascript:alert(1)',
    'file:///C:/Windows/win.ini',
    'data:text/html,oi',
    'ftp://jogo.com',
    'https://usuario:senha@jogo.com',
    'jogo',
    'https://jogo .com',
  ]) {
    expect(checkGameUrl(url).ok, url).toBe(false);
  }
});

test('valida nome e ícone', () => {
  expect(validateGameInput({ ...input, name: '   ' }).ok).toBe(false);
  expect(validateGameInput({ ...input, name: 'x'.repeat(61) }).ok).toBe(false);
  expect(validateGameInput({ ...input, icon: 'https://site.com/i.png' }).ok).toBe(false);
  expect(validateGameInput(null).ok).toBe(false);
});

test('adiciona, edita, remove e persiste', () => {
  const store = new LibraryStore(file);
  const added = store.add(input);
  if (!added.ok) throw new Error('deveria adicionar');

  expect(store.update(added.game.id, { ...input, name: 'Novo nome' }).ok).toBe(true);
  expect(new LibraryStore(file).list()).toMatchObject([{ id: added.game.id, name: 'Novo nome' }]);

  expect(store.remove(added.game.id)).toBe(true);
  expect(store.remove(added.game.id)).toBe(false);
  expect(new LibraryStore(file).list()).toEqual([]);
});

test('dados inválidos não são gravados', () => {
  const store = new LibraryStore(file);
  expect(store.add({ ...input, url: 'javascript:alert(1)' }).ok).toBe(false);
  expect(store.update('inexistente', input)).toEqual({ ok: false, notFound: true });
  expect(readdirSync(dir)).toEqual([]);
});

test('arquivo corrompido é preservado em vez de sobrescrito', () => {
  writeFileSync(file, '{ quebrado');
  const store = new LibraryStore(file);
  expect(store.list()).toEqual([]);
  expect(store.warning).toContain('corrompido');
  const backup = readdirSync(dir).find((name) => name.includes('corrompido'));
  expect(readFileSync(join(dir, backup!), 'utf8')).toBe('{ quebrado');
});
