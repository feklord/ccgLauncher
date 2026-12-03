import {
  closeSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  writeSync,
} from 'node:fs';
import { dirname } from 'node:path';

/**
 * Grava JSON de forma atômica: escreve num temporário e renomeia por cima.
 * Se o app cair no meio, o arquivo anterior continua inteiro.
 */
export function writeJsonAtomic(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.tmp`;
  const fd = openSync(temp, 'w');
  try {
    writeSync(fd, JSON.stringify(data, null, 2));
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(temp, path);
}

export interface Loaded<T> {
  /** null na primeira execução ou se o arquivo estava ilegível. */
  data: T | null;
  /** Preenchido se o arquivo existente não pôde ser lido e foi preservado à parte. */
  warning: string | null;
}

/**
 * Lê e interpreta um JSON. Conteúdo inválido é renomeado, nunca sobrescrito.
 * Erros de leitura (permissão etc.) sobem: começar vazio apagaria os dados.
 */
export function readJsonSafe<T>(
  path: string,
  label: string,
  parse: (raw: unknown) => T,
): Loaded<T> {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { data: null, warning: null };
    throw error;
  }
  try {
    return { data: parse(JSON.parse(text)), warning: null };
  } catch {
    const backup = `${path}.corrompido-${Date.now()}`;
    renameSync(path, backup);
    return {
      data: null,
      warning: `O arquivo de ${label} estava ilegível. Uma cópia foi guardada em: ${backup}`,
    };
  }
}
