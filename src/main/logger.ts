import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MAX_BYTES = 512 * 1024;

export type Log = (message: string) => void;

/**
 * Registro simples em arquivo, com uma cópia anterior. Nunca registrar nomes de
 * sessão, endereços completos, cookies ou qualquer dado de login.
 */
export function createLogger(dir: string): Log {
  const file = join(dir, 'ccglauncher.log');
  return (message) => {
    try {
      mkdirSync(dir, { recursive: true });
      if ((statSync(file, { throwIfNoEntry: false })?.size ?? 0) > MAX_BYTES) {
        renameSync(file, `${file}.anterior`);
      }
      appendFileSync(file, `${new Date().toISOString()} ${redact(message)}\n`);
    } catch (error) {
      // Falhar ao registrar não pode derrubar o app.
      console.error('Não foi possível gravar o registro', error);
    }
  };
}

/** Reduz endereços à origem: caminho e parâmetros podem carregar tokens. */
export function redact(message: string): string {
  return message.replace(/\bhttps?:\/\/[^\s'")]+/g, (url) => {
    try {
      return new URL(url).origin;
    } catch {
      return '[endereço]';
    }
  });
}
