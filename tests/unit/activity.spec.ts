import { expect, test } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ActivityLog } from '../../src/main/activity-log';
import { formatDuration, GAP_MAX_MS } from '../../src/shared/activity';

const ID = '11111111-1111-4111-8111-111111111111';
const NOON = new Date(2026, 0, 10, 12).getTime();
const MIN = 60_000;

let dir: string;
test.beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'ccg-atividade-'))));
test.afterEach(() => rmSync(dir, { recursive: true, force: true }));

const open = () => new ActivityLog(join(dir, 'activity.json'));

test('soma o tempo conectado e guarda entre execuções', () => {
  const log = open();
  log.up(ID, NOON);
  log.flush(NOON + 4 * MIN);
  log.down(ID, NOON + 6 * MIN);
  log.flush(NOON + 8 * MIN);
  expect(open().snapshot(NOON + 9 * MIN)[ID]!.uptimeMs).toBe(6 * MIN);
});

test('computador suspenso não conta como tempo ligado', () => {
  const log = open();
  log.up(ID, NOON);
  expect(log.snapshot(NOON + GAP_MAX_MS + MIN)[ID]).toBeUndefined();
});

test('falhas seguidas são uma queda só, e a volta diz quanto tempo levou', () => {
  const log = open();
  log.drop(ID, 'error', NOON);
  log.drop(ID, 'error', NOON + 5_000);
  expect(log.back(ID, true, NOON + 20_000)).toBe(20);
  expect(log.back(ID, true, NOON + 30_000)).toBeNull();
  const { drops, events } = log.snapshot(NOON + MIN)[ID]!;
  expect(drops).toBe(1);
  expect(events.map((e) => e.kind)).toEqual(['back', 'error']);
});

test('no dia seguinte os contadores zeram e o histórico fica', () => {
  const log = open();
  log.drop(ID, 'crashed', NOON);
  const next = log.snapshot(NOON + 24 * 60 * MIN)[ID]!;
  expect(next).toMatchObject({ drops: 0, uptimeMs: 0 });
  expect(next.events).toHaveLength(1);
});

test('duração em palavras', () => {
  expect(formatDuration(30_000)).toBe('menos de 1 min');
  expect(formatDuration(5 * MIN)).toBe('5 min');
  expect(formatDuration(431 * MIN)).toBe('7 h 11 min');
});
