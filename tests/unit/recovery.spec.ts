import { isNewer, updateMode } from '../../src/shared/update';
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

test('só versões realmente mais novas contam como atualização', () => {
  expect(isNewer('v0.6.0', '0.5.0')).toBe(true);
  expect(isNewer('0.10.0', '0.9.9')).toBe(true);
  expect(isNewer('v0.6.0', '0.6.0')).toBe(false);
  expect(isNewer('v0.5.9', '0.6.0')).toBe(false);
  expect(isNewer('nightly', '0.6.0')).toBe(false);
  expect(updateMode('win32', false, false)).toBe('off');
  expect(updateMode('win32', true, false)).toBe('auto');
  expect(updateMode('linux', true, true)).toBe('auto');
  expect(updateMode('linux', true, false)).toBe('manual');
});
