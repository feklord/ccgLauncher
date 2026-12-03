import { expect, test } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LibraryStore } from '../../src/main/library-store';
import { restoreBackup } from '../../src/main/restore';
import { SessionStore } from '../../src/main/session-store';
import { buildBackup, parseBackup } from '../../src/shared/backup';
import { environmentText, ISSUES_URL, issueUrl } from '../../src/shared/feedback';

let folder: string;
test.beforeEach(() => (folder = mkdtempSync(join(tmpdir(), 'ccg-backup-'))));
test.afterEach(() => rmSync(folder, { recursive: true, force: true }));

const stores = (name: string) => ({
  library: new LibraryStore(join(folder, `${name}-library.json`)),
  sessions: new SessionStore(join(folder, `${name}-sessions.json`)),
});

function filled() {
  const { library, sessions } = stores('origem');
  const game = library.add({ name: 'Jogo', url: 'https://jogo.com', icon: null });
  if (!game.ok) throw new Error('jogo inválido');
  const a = sessions.create(game.game.id, 'Principal');
  const b = sessions.create(game.game.id, 'Alt');
  sessions.setZoom(b.id, 1.5);
  sessions.saveGroup('Noite', [b.id, a.id, 'inexistente', a.id]);
  return { library, sessions, a, b };
}

test('grupos substituem pelo nome e acompanham a exclusão das sessões', () => {
  const { sessions, a, b } = filled();
  expect(sessions.groups()[0]!.sessions).toEqual([b.id, a.id]);
  sessions.saveGroup('noite', [a.id]);
  expect(sessions.groups()).toHaveLength(1);
  sessions.saveGroup('   ', [a.id]);
  sessions.saveGroup('Vazio', []);
  expect(sessions.groups()).toHaveLength(1);
  sessions.remove(a.id);
  expect(sessions.groups()).toEqual([]);
  expect(new SessionStore(join(folder, 'origem-sessions.json')).groups()).toEqual([]);
});

test('o backup restaura jogos, sessões e grupos sem duplicar nem apagar', () => {
  const { library, sessions } = filled();
  const backup = parseBackup(
    JSON.parse(JSON.stringify(buildBackup(library.list(), sessions.list(), sessions.groups()))),
  )!;
  const other = stores('destino');
  other.library.add({ name: 'Meu', url: 'https://meu.com', icon: null });
  const restore = () => restoreBackup(backup, other.library, other.sessions);
  expect(restore()).toEqual({ games: 1, sessions: 2, groups: 1 });
  expect(restore()).toEqual({ games: 0, sessions: 0, groups: 0 });
  expect(other.library.list().map((g) => g.name)).toEqual(['Meu', 'Jogo']);
  const restored = other.sessions.list();
  expect(restored.map((s) => [s.name, s.zoom])).toEqual([
    ['Principal', 1],
    ['Alt', 1.5],
  ]);
  expect(other.sessions.openIds()).toEqual([]);
  expect(other.sessions.groups()[0]!.sessions).toEqual([restored[1]!.id, restored[0]!.id]);
});

test('arquivo estranho é recusado por inteiro', () => {
  const good = buildBackup([], [], []);
  expect(parseBackup(good)).toEqual(good);
  for (const bad of [
    null,
    {},
    { ...good, version: 2 },
    { ...good, games: [{ ref: 'x', name: 'X', url: 'file:///c:/segredo', icon: null }] },
    { ...good, sessions: [{ ref: 's', game: 'nenhum', name: 'S' }] },
  ]) {
    expect(parseBackup(bad)).toBeNull();
  }
});

test('o relato leva só a versão do app e do sistema, para um endereço fixo', () => {
  const environment = { version: '1.2.3', platform: 'win32', system: '10.0' };
  const url = new URL(issueUrl('problem', environment));
  expect(`${url.origin}${url.pathname}`).toBe(ISSUES_URL);
  expect(url.searchParams.get('body')).toContain(environmentText(environment));
});
