import { shell, type BrowserWindow, type Session, type WebContents } from 'electron';
import { isSafeExternalUrl } from './security';

/** Preferências de qualquer página de jogo: sem preload, sem Node, com sandbox. */
export const GAME_WEB_PREFERENCES = {
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  webSecurity: true,
  webviewTag: false,
  // Jogos idle precisam continuar rodando quando a sessão está escondida.
  backgroundThrottling: false,
} as const;

const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'fullscreen']);

const configured = new WeakSet<Session>();

/** Nega permissões (câmera, microfone, localização etc.) e downloads. */
export function hardenGameSession(ses: Session): void {
  if (configured.has(ses)) return;
  configured.add(ses);
  ses.setPermissionRequestHandler((_wc, permission, callback) =>
    callback(ALLOWED_PERMISSIONS.has(permission)),
  );
  ses.setPermissionCheckHandler((_wc, permission) => ALLOWED_PERMISSIONS.has(permission));
  ses.on('will-download', (event) => event.preventDefault());
}

function sameOrigin(a: string, b: string): boolean {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

/**
 * Política de navegação de uma página de jogo (e dos popups que ela abrir):
 * - só http(s), nada de file: ou protocolos de outros programas;
 * - popup com janela própria (login OAuth) abre dentro da mesma sessão;
 * - link em "nova aba" para outro site vai para o navegador padrão.
 */
export function guardGameContents(
  contents: WebContents,
  parent: () => BrowserWindow | null,
  onPopup: (popup: BrowserWindow) => void,
): void {
  const blockUnsafe = (event: { preventDefault(): void }, url: string) => {
    if (!isSafeExternalUrl(url)) event.preventDefault();
  };
  contents.on('will-navigate', (event, url) => blockUnsafe(event, url));
  contents.on('will-redirect', (event, url) => blockUnsafe(event, url));

  contents.setWindowOpenHandler(({ url, disposition }) => {
    const isPopup = disposition === 'new-window';
    // Popups de login costumam abrir em about:blank e navegar depois.
    const allowedUrl = url === 'about:blank' || isSafeExternalUrl(url);
    if (!allowedUrl) return { action: 'deny' };
    if (!isPopup && url !== 'about:blank' && !sameOrigin(url, contents.getURL())) {
      void shell.openExternal(url);
      return { action: 'deny' };
    }
    const owner = parent();
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        ...(owner ? { parent: owner } : {}),
        width: 520,
        height: 700,
        autoHideMenuBar: true,
        webPreferences: { ...GAME_WEB_PREFERENCES },
      },
    };
  });

  contents.on('did-create-window', (popup) => {
    onPopup(popup);
    guardGameContents(popup.webContents, parent, onPopup);
  });
}
