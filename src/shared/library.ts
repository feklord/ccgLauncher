/**
 * Modelo e validação da biblioteca de jogos.
 * Código puro (sem Node nem DOM): usado pelo main, pela UI e pelos testes.
 */

export const NAME_MAX = 60;
export const URL_MAX = 2048;
/** Limite do ícone já convertido (data URL PNG). */
export const ICON_MAX = 200_000;

export interface Game {
  id: string;
  name: string;
  url: string;
  /** data:image/png;base64,... ou null para usar a inicial do nome. */
  icon: string | null;
  /** O jogo pode mostrar notificações, e o app avisa se uma sessão dele parar. */
  notifications: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Campos que o usuário preenche. */
export interface GameInput {
  name: string;
  url: string;
  icon: string | null;
  /** Ausente = ligado. */
  notifications?: boolean;
}

export type FieldErrors = Partial<Record<keyof GameInput, string>>;

export type Validation =
  { ok: true; value: Required<GameInput> } | { ok: false; errors: FieldErrors };

export type UrlCheck = { ok: true; url: string; insecure: boolean } | { ok: false; error: string };

export function checkGameUrl(raw: string): UrlCheck {
  const text = raw.trim();
  if (!text) return { ok: false, error: 'Informe o endereço do jogo.' };
  if (text.length > URL_MAX) return { ok: false, error: 'Endereço longo demais.' };
  if (/\s/.test(text)) return { ok: false, error: 'O endereço não pode conter espaços.' };

  // "pokeidle.io/app" vira "https://pokeidle.io/app"; "localhost:3000" também.
  const hasScheme = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(text);
  let parsed: URL;
  try {
    parsed = new URL(hasScheme ? text : `https://${text}`);
  } catch {
    return { ok: false, error: 'Endereço inválido.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Use um endereço que comece com https:// (ou http://).' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Não coloque usuário ou senha no endereço.' };
  }
  const host = parsed.hostname;
  if (!host.includes('.') && host !== 'localhost' && !host.startsWith('[')) {
    return { ok: false, error: 'Endereço inválido: falta o domínio (ex.: jogo.com).' };
  }

  return { ok: true, url: parsed.toString(), insecure: parsed.protocol === 'http:' };
}

export function isValidIcon(icon: unknown): icon is string {
  return (
    typeof icon === 'string' &&
    icon.length <= ICON_MAX &&
    /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(icon)
  );
}

/** Valida dados vindos de fora (IPC ou disco): não confia no tipo. */
export function validateGameInput(input: unknown): Validation {
  const data = (typeof input === 'object' && input !== null ? input : {}) as Record<
    string,
    unknown
  >;
  const errors: FieldErrors = {};

  const name = typeof data['name'] === 'string' ? data['name'].trim() : '';
  if (!name) errors.name = 'Informe o nome do jogo.';
  else if (name.length > NAME_MAX) errors.name = `Use no máximo ${NAME_MAX} caracteres.`;

  const url = checkGameUrl(typeof data['url'] === 'string' ? data['url'] : '');
  if (!url.ok) errors.url = url.error;

  const icon = data['icon'] ?? null;
  if (icon !== null && !isValidIcon(icon)) errors.icon = 'Ícone inválido.';

  if (Object.keys(errors).length > 0 || !url.ok) return { ok: false, errors };
  const notifications = data['notifications'] !== false;
  return { ok: true, value: { name, url: url.url, icon: icon as string | null, notifications } };
}
