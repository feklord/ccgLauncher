import { test, expect } from '@playwright/test';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createLogger, redact } from '../../src/main/logger';
import { retryDelay } from '../../src/shared/recovery';

test('falha de carregamento insiste; travamento repetido desiste', () => {
  expect([0, 1, 2, 3, 4, 50].map((n) => retryDelay('error', n))).toEqual([5, 15, 30, 60, 60, 60]);
  expect([0, 1, 2, 3].map((n) => retryDelay('crashed', n))).toEqual([3, 10, 30, null]);
});

test('o registro não guarda caminho, parâmetros nem credenciais de endereços', () => {
  expect(redact('falhou https://user:senha@jogo.com/a?token=abc (erro)')).toBe(
    'falhou https://jogo.com (erro)',
  );
});

test('o registro é rotacionado quando cresce', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ccg-log-'));
  const log = createLogger(dir);
  log('x'.repeat(600 * 1024));
  log('depois');
  expect(readdirSync(dir).sort()).toEqual(['ccglauncher.log', 'ccglauncher.log.anterior']);
  expect(readFileSync(join(dir, 'ccglauncher.log'), 'utf8')).toContain('depois');
  rmSync(dir, { recursive: true, force: true });
});
