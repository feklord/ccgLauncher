import { app } from 'electron';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** URL de onde a UI privilegiada é servida (dev server ou arquivo local). */
function appOrigins(): string[] {
  const origins: string[] = [];
  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && devUrl) origins.push(new URL(devUrl).origin);
  return origins;
}

const rendererFile = (): string =>
  pathToFileURL(join(__dirname, '../renderer/index.html')).toString();

/** true se a URL pertence à interface do próprio app. */
export function isAppUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol === 'file:') {
    return url.split(/[?#]/)[0] === rendererFile();
  }
  return appOrigins().includes(parsed.origin);
}

/** Só http(s) podem ser entregues ao navegador padrão do sistema. */
export function isSafeExternalUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}
