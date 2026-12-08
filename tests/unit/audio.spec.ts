import { test, expect } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SessionStore } from '../../src/main/session-store';
import { cleanVolume } from '../../src/shared/audio';
import { buildBackup, parseBackup } from '../../src/shared/backup';

test('o volume fica entre 0 e 100, e o que não for número vira 100', () => {
  expect([cleanVolume(40), cleanVolume(-5), cleanVolume(250), cleanVolume(33.6)]).toEqual([
    40, 0, 100, 34,
  ]);
  expect([cleanVolume(undefined), cleanVolume('50'), cleanVolume(NaN)]).toEqual([100, 100, 100]);
});

test('o volume é guardado por sessão e vai no backup; backups antigos ficam em 100', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ccg-audio-'));
  const store = new SessionStore(join(dir, 'sessions.json'));
  const a = store.create('jogo', 'A');
  store.create('jogo', 'B');
  store.setVolume(a.id, 35);
  const saved = new SessionStore(join(dir, 'sessions.json')).list();
  expect(saved.map((s) => s.volume)).toEqual([35, 100]);

  const game = {
    id: 'jogo',
    name: 'Jogo',
    url: 'https://exemplo.test/',
    icon: null,
    notifications: false,
    createdAt: '',
    updatedAt: '',
  };
  const backup = buildBackup([game], saved, []);
  expect(parseBackup(backup)?.sessions.map((s) => s.volume)).toEqual([35, 100]);
  const old = { ...backup, sessions: backup.sessions.map((s) => ({ ...s, volume: undefined })) };
  expect(parseBackup(old)?.sessions.map((s) => s.volume)).toEqual([100, 100]);
  rmSync(dir, { recursive: true, force: true });
});
