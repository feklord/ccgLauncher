import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SessionStore } from '../../src/main/session-store';
import { SettingsStore } from '../../src/main/settings-store';
import { dueToHibernate } from '../../src/shared/hibernate';
import { fitZoom, parseBounds } from '../../src/shared/session';
import { moveTab, neighborTab, tabShortcut } from '../../src/shared/tabs';

let dir: string;
let file: string;

test.beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ccg-unit-'));
  file = join(dir, 'sessions.json');
});

test.afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('cria, renomeia sem trocar o id, exclui e persiste', () => {
  const store = new SessionStore(file);
  const first = store.create('jogo', '');
  const second = store.create('jogo', '  Conta principal ');
  expect(first.name).toBe('Sessão 1');
  expect(second.name).toBe('Conta principal');
  expect(first.id).not.toBe(second.id);

  expect(store.rename(first.id, 'Outra')).toBe(true);
  expect(store.rename(first.id, '   ')).toBe(false);
  expect(new SessionStore(file).get(first.id)?.name).toBe('Outra');

  expect(store.remove(first.id)).toBe(true);
  const reloaded = new SessionStore(file);
  expect(reloaded.list().map((s) => s.id)).toEqual([second.id]);
  expect(reloaded.pendingDelete()).toEqual([first.id]);
  reloaded.clearPending([first.id]);
  expect(new SessionStore(file).pendingDelete()).toEqual([]);
});

test('as abas mudam de ordem, e uma ordem incompleta ou estranha é recusada', () => {
  const store = new SessionStore(file);
  const [a, b, c] = ['A', 'B', 'C'].map((name) => store.create('jogo', name).id);
  expect(moveTab([a!, b!, c!], c!, a!)).toEqual([c, a, b]);
  expect(moveTab([a!, b!, c!], a!, c!)).toEqual([b, c, a]);
  expect(store.reorder([c, a, b])).toBe(true);
  expect(new SessionStore(file).list().map((s) => s.name)).toEqual(['C', 'A', 'B']);
  for (const bad of [[a, b], [a, a, b], [a, b, 'x'], 'abc', null]) {
    expect(store.reorder(bad)).toBe(false);
  }
});

test('atalhos de aba e escolha da vizinha ao fechar', () => {
  const key = (value: string, extra = {}) =>
    tabShortcut({
      type: 'keyDown',
      key: value,
      control: true,
      alt: false,
      shift: false,
      meta: false,
      ...extra,
    });
  expect(key('2')).toEqual({ type: 'select', index: 1 });
  expect(key('9')).toEqual({ type: 'last' });
  expect(key('Tab', { shift: true })).toEqual({ type: 'step', delta: -1 });
  expect(key('W')).toEqual({ type: 'close' });
  expect(key('w', { control: false })).toBeNull();
  expect(key('2', { alt: true })).toBeNull();
  expect(key('c')).toBeNull();
  expect(key('1', { type: 'keyUp' })).toBeNull();
  const tabs = [
    { id: 'a', status: 'ready' },
    { id: 'b', status: 'ready' },
    { id: 'c', status: 'closed' },
  ];
  expect(neighborTab(tabs, 'a')?.id).toBe('b');
  expect(neighborTab(tabs, 'b')?.id).toBe('a');
  expect(neighborTab([tabs[0]!], 'a')).toBeNull();
});

test('recusa ids que poderiam escapar da pasta de dados', () => {
  writeFileSync(file, JSON.stringify({ version: 1, sessions: [], pendingDelete: ['../../x'] }));
  const store = new SessionStore(file);
  expect(store.pendingDelete()).toEqual([]);
  expect(store.warning).toContain('corrompido');
});

test('valida o retângulo vindo da interface', () => {
  expect(parseBounds({ x: 0, y: 1, width: 2, height: 3 })).not.toBeNull();
  for (const bad of [null, {}, { x: -1, y: 0, width: 1, height: 1 }, { x: 0, y: 0, width: NaN }]) {
    expect(parseBounds(bad)).toBeNull();
  }
});

test('lê arquivos antigos, sem o registro de sessões abertas', () => {
  const id = '11111111-1111-1111-1111-111111111111';
  const session = { id, gameId: 'jogo', name: 'Antiga', createdAt: '' };
  writeFileSync(file, JSON.stringify({ version: 1, sessions: [session], pendingDelete: [] }));
  const store = new SessionStore(file);
  expect(store.warning).toBeNull();
  expect(store.openIds()).toEqual([]);

  store.setOpen(id, true);
  store.setLastActive(id);
  const reloaded = new SessionStore(file);
  expect(reloaded.openIds()).toEqual([id]);
  expect(reloaded.lastActive()).toBe(id);
  reloaded.remove(id);
  expect(reloaded.openIds()).toEqual([]);
  expect(reloaded.lastActive()).toBeNull();
});

test('configurações antigas ganham o padrão da bandeja e valores estranhos são ignorados', () => {
  const settingsFile = join(dir, 'settings.json');
  writeFileSync(settingsFile, JSON.stringify({ version: 1, restore: 'none' }));
  const store = new SettingsStore(settingsFile);
  expect(store.get()).toEqual({
    restore: 'none',
    closeAction: 'tray',
    closeChosen: false,
    autoRecover: true,
    memoryMode: 'balanced',
    hibernateMinutes: 0,
    theme: 'roxo',
  });
  expect(store.setMemoryMode('turbo').memoryMode).toBe('balanced');
  store.setMemoryMode('saver');
  expect(store.setHibernate(7).hibernateMinutes).toBe(0);
  store.setHibernate(30);
  expect(store.setTheme('dourado').theme).toBe('roxo');
  store.setTheme('azul');
  expect(store.setCloseAction('explodir').closeAction).toBe('tray');
  store.setCloseAction('quit');
  store.setAutoRecover('nao');
  store.setAutoRecover(false);
  expect(new SettingsStore(settingsFile).get()).toEqual({
    restore: 'none',
    closeAction: 'quit',
    closeChosen: true,
    autoRecover: false,
    memoryMode: 'saver',
    hibernateMinutes: 30,
    theme: 'azul',
  });
});

test('o zoom da grade reduz o jogo sem ampliar nem sumir', () => {
  expect(fitZoom({ x: 0, y: 0, width: 600, height: 350 })).toBe(0.5);
  expect(fitZoom({ x: 0, y: 0, width: 1600, height: 900 })).toBe(1);
  expect(fitZoom({ x: 0, y: 0, width: 100, height: 100 })).toBe(0.45);
});

test('só hibernam sessões minimizadas além do prazo, e nunca com a opção desligada', () => {
  const since = new Map([
    ['velha', 0],
    ['nova', 10 * 60_000],
  ]);
  expect(dueToHibernate(since, 16 * 60_000, 15)).toEqual(['velha']);
  expect(dueToHibernate(since, 16 * 60_000, 30)).toEqual([]);
  expect(dueToHibernate(since, 999 * 60_000, 0)).toEqual([]);
});
