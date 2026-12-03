/** Envio de sugestões e problemas: só montamos o texto; quem envia é a pessoa. Código puro. */

export const ISSUES_URL = 'https://github.com/feklord/ccgLauncher/issues/new';

export const FEEDBACK_KINDS = ['idea', 'problem'] as const;

export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const isFeedbackKind = (value: unknown): value is FeedbackKind =>
  (FEEDBACK_KINDS as readonly unknown[]).includes(value);

export interface Environment {
  version: string;
  platform: string;
  system: string;
}

/** Nada sobre jogos, contas ou o usuário: só o necessário para reproduzir um problema. */
export const environmentText = ({ version, platform, system }: Environment): string =>
  `ccgLauncher ${version} · ${platform} ${system}`;

export function issueUrl(kind: FeedbackKind, environment: Environment): string {
  const [title, question] =
    kind === 'idea'
      ? ['Sugestão: ', 'Qual é a sua ideia?']
      : ['Problema: ', 'O que aconteceu? O que você esperava?'];
  const body = `${question}\n\n\n---\n${environmentText(environment)}`;
  return `${ISSUES_URL}?${new URLSearchParams({ title, body }).toString()}`;
}
