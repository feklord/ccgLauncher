import { app, nativeImage, type NativeImage, type Session } from 'electron';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isValidIcon } from '../shared/library';

const MAX_BYTES = 1024 * 1024;
const TIMEOUT_MS = 10_000;
const SIZE = 128;

/**
 * Baixa o ícone anunciado pela página e devolve um data URL PNG, ou null.
 * O endereço e os bytes vêm de conteúdo não confiável: só http(s)/data, tamanho
 * limitado, e o que chega à interface é sempre um PNG gerado de novo aqui.
 */
export async function faviconFrom(ses: Session, urls: string[]): Promise<string | null> {
  // PNG costuma ter resolução melhor que .ico.
  const ordered = [...urls].sort((a, b) => Number(/\.ico\b/i.test(a)) - Number(/\.ico\b/i.test(b)));
  for (const url of ordered.slice(0, 4)) {
    if (!/^(https?:|data:image\/)/i.test(url)) continue;
    try {
      const response = await ses.fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok || Number(response.headers.get('content-length') ?? 0) > MAX_BYTES) continue;
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length === 0 || bytes.length > MAX_BYTES) continue;
      const icon = toPng(decode(bytes));
      if (icon) return icon;
    } catch {
      // Ícone é enfeite: se falhar, tenta o próximo e segue sem ele.
    }
  }
  return null;
}

function decode(bytes: Buffer): NativeImage {
  const image = nativeImage.createFromBuffer(bytes);
  // .ico (assinatura 00 00 01 00) só é lido a partir de arquivo, e só no Windows.
  if (!image.isEmpty() || bytes.readUInt32LE(0) !== 0x00010000) return image;
  const file = join(app.getPath('temp'), `ccg-favicon-${process.pid}-${Date.now()}.ico`);
  writeFileSync(file, bytes);
  try {
    return nativeImage.createFromPath(file);
  } finally {
    rmSync(file, { force: true });
  }
}

function toPng(image: NativeImage): string | null {
  if (image.isEmpty()) return null;
  const { width, height } = image.getSize();
  const scaled =
    Math.max(width, height) > SIZE
      ? image.resize(width >= height ? { width: SIZE } : { height: SIZE })
      : image;
  const url = scaled.toDataURL();
  return isValidIcon(url) ? url : null;
}
