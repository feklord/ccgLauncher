import { expect, test } from '@playwright/test';
import { cssVariable, paletteOf, THEMES } from '../../src/shared/theme';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

test('toda paleta continua legível', () => {
  for (const theme of THEMES) {
    const p = paletteOf(theme);
    for (const color of Object.values(p)) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(contrast(p.text, p.bgElev), `${theme}: texto`).toBeGreaterThan(7);
    expect(contrast(p.muted, p.bgElev), `${theme}: texto secundário`).toBeGreaterThan(4.5);
    expect(contrast(p.accent, p.bgElev), `${theme}: destaque`).toBeGreaterThan(4.5);
    expect(contrast(p.onAccent, p.primaryTo), `${theme}: botão principal`).toBeGreaterThan(4);
  }
});

test('o roxo é o padrão original e os nomes viram variáveis CSS', () => {
  expect(paletteOf('roxo').accent).toBe('#a974ff');
  expect(cssVariable('bgElev')).toBe('--bg-elev');
});
