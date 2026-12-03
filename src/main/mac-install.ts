/**
 * Atualização no macOS. O atualizador do sistema exige app assinado pela Apple; aqui o próprio app
 * baixa o .zip da versão, confere o conteúdo e troca o .app. Só usa o Node, para poder ser testado
 * sem o Electron.
 */
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { access, constants, mkdir, mkdtemp, readdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export interface MacAsset {
  url: string;
  sha512: string;
  size?: number;
}

const NAME = /^ccgLauncher-\d+\.\d+\.\d+-(arm64|x64)\.zip$/;

/** O .zip do processador deste Mac. Nomes fora do padrão são recusados. */
export function macAsset(files: readonly MacAsset[], arch: string): MacAsset | null {
  return files.find((file) => NAME.exec(file.url)?.[1] === arch) ?? null;
}

/** Endereço montado aqui: a lista de arquivos só informa o nome. */
export const assetUrl = (version: string, name: string): string =>
  `https://github.com/feklord/ccgLauncher/releases/download/v${encodeURIComponent(version)}/${encodeURIComponent(name)}`;

async function sha512(file: string): Promise<string> {
  const hash = createHash('sha512');
  await pipeline(createReadStream(file), hash);
  return hash.digest('base64');
}

type Fetcher = (url: string) => Promise<Response>;

/** Baixa para `target` e só deixa o arquivo lá se o conteúdo for exatamente o publicado. */
export async function download(
  url: string,
  target: string,
  expected: MacAsset,
  fetcher: Fetcher,
  onProgress: (percent: number) => void = () => {},
): Promise<void> {
  // Já baixado numa execução anterior.
  if ((await sha512(target).catch(() => null)) === expected.sha512) return;
  await mkdir(dirname(target), { recursive: true });
  const partial = `${target}.parte`;
  try {
    const response = await fetcher(url);
    if (!response.ok || !response.body) throw new Error(`resposta ${response.status}`);
    let received = 0;
    const count = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        received += chunk.length;
        if (expected.size) onProgress(Math.min(100, Math.round((received / expected.size) * 100)));
        done(null, chunk);
      },
    });
    await pipeline(
      Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
      count,
      createWriteStream(partial),
    );
    if ((await sha512(partial)) !== expected.sha512) {
      throw new Error('o arquivo baixado não confere com o publicado');
    }
    await rename(partial, target);
  } finally {
    await rm(partial, { force: true });
  }
}

/** O .app em execução, a partir do executável dentro dele. */
export function bundlePath(executable: string): string | null {
  const bundle = dirname(dirname(dirname(executable)));
  return bundle.endsWith('.app') ? bundle : null;
}

export type Blocker = 'temporary' | 'readonly' | null;

/**
 * temporary: o macOS está rodando o app de uma cópia provisória ou direto do .dmg.
 * readonly: sem permissão para trocar o app onde ele está.
 */
export async function replaceBlocker(bundle: string): Promise<Blocker> {
  if (bundle.includes('/AppTranslocation/') || bundle.startsWith('/Volumes/')) return 'temporary';
  try {
    await access(dirname(bundle), constants.W_OK);
    await access(bundle, constants.W_OK);
    return null;
  } catch {
    return 'readonly';
  }
}

const STAGING = '.ccglauncher-update-';

/**
 * Troca o .app pela versão do .zip. A antiga fica guardada ao lado até a próxima abertura, e volta
 * para o lugar se a troca falhar no meio.
 */
export async function swapBundle(
  zip: string,
  bundle: string,
  extract: (zip: string, folder: string) => Promise<void>,
): Promise<void> {
  // Na mesma pasta do app: mover é instantâneo e não atravessa discos.
  const staging = await mkdtemp(join(dirname(bundle), STAGING));
  try {
    await extract(zip, staging);
    const next = join(staging, 'ccgLauncher.app');
    if (!(await stat(next)).isDirectory()) throw new Error('o pacote não contém o app');
    const previous = join(staging, 'anterior.app');
    await rename(bundle, previous);
    try {
      await rename(next, bundle);
    } catch (error) {
      await rename(previous, bundle);
      throw error;
    }
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    throw error;
  }
}

/** Apaga o que sobrou de atualizações anteriores. */
export async function removeLeftovers(bundle: string): Promise<void> {
  const folder = dirname(bundle);
  for (const name of await readdir(folder)) {
    if (name.startsWith(STAGING)) await rm(join(folder, name), { recursive: true, force: true });
  }
}
