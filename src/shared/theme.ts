/** Paletas de cores do app. Código puro. */

export const THEMES = [
  'roxo',
  'azul',
  'ciano',
  'verde',
  'laranja',
  'vermelho',
  'rosa',
  'cinza',
] as const;

export type ThemeName = (typeof THEMES)[number];

export const isThemeName = (value: unknown): value is ThemeName =>
  (THEMES as readonly unknown[]).includes(value);

/** O roxo original; as outras paletas são ele com outro matiz, mantendo a luminosidade. */
const BASE = {
  bg: '#120d1f',
  bgElev: '#1b1430',
  bgHover: '#2b2049',
  border: '#3b2d64',
  text: '#ede9f8',
  muted: '#9d93bb',
  accent: '#a974ff',
  onAccent: '#170b30',
  primaryFrom: '#bd8cff',
  primaryTo: '#9257f5',
  dockTop: '#2a1d4f',
};

export type Palette = typeof BASE;

const BASE_HUE = 263;

/** Matiz de cada paleta e quanto da saturação original ela mantém. */
const TONES: Record<ThemeName, { hue: number; saturation: number }> = {
  roxo: { hue: BASE_HUE, saturation: 1 },
  azul: { hue: 214, saturation: 1 },
  ciano: { hue: 188, saturation: 0.85 },
  verde: { hue: 142, saturation: 0.7 },
  laranja: { hue: 26, saturation: 0.9 },
  vermelho: { hue: 356, saturation: 0.9 },
  rosa: { hue: 325, saturation: 0.9 },
  cinza: { hue: 240, saturation: 0.1 },
};

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  const chroma = max - min;
  if (chroma === 0) return [0, 0, light];
  const saturation = chroma / (1 - Math.abs(2 * light - 1));
  const sextant =
    max === r
      ? ((g - b) / chroma + 6) % 6
      : max === g
        ? (b - r) / chroma + 2
        : (r - g) / chroma + 4;
  return [sextant * 60, saturation, light];
}

function toHex(hue: number, saturation: number, light: number): string {
  const channel = (offset: number) => {
    const k = (offset + hue / 30) % 12;
    const amount = saturation * Math.min(light, 1 - light);
    const value = light - amount * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** Leva uma cor do roxo original para a paleta escolhida. */
export function recolor(color: string, theme: ThemeName): string {
  if (theme === 'roxo') return color;
  const tone = TONES[theme];
  const [hue, saturation, light] = toHsl(color);
  const shifted = (hue + tone.hue - BASE_HUE + 360) % 360;
  return toHex(shifted, Math.min(1, saturation) * tone.saturation, light);
}

export function paletteOf(theme: ThemeName): Palette {
  const entries = Object.entries(BASE).map(([key, color]) => [key, recolor(color, theme)]);
  return Object.fromEntries(entries) as Palette;
}

/** `bgElev` vira `--bg-elev`. */
export const cssVariable = (key: string): string =>
  `--${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;

export const APP_ID = 'com.crazycowgaming.ccglauncher';

/**
 * Identidade na barra de tarefas do Windows. Com a mesma identidade, o Windows insiste no ícone que
 * já conhece; cada cor ganha a sua, e os atalhos recebem a mesma.
 */
export const appIdFor = (theme: ThemeName): string =>
  theme === 'roxo' ? APP_ID : `${APP_ID}.${theme}`;
