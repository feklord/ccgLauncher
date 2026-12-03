// Gera resources/icons/<paleta>.png, .ico e .dock.png, e o resources/icon-mac.png, a partir de
// resources/icon.svg.
// Uso: node tools/make-icons.mjs (só precisa rodar quando o desenho ou as paletas mudarem).
import { _electron } from '@playwright/test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { recolor, THEMES } from '../src/shared/theme.ts';

const SIZES = [16, 24, 32, 48, 64, 128, 256];
/** Fundo, contorno, mancha e olhos. Branco, chifres e focinho não mudam. */
const TINTED = ['#b57dff', '#5b2bb5', '#2a1452', '#3a2466', '#1c0d38'];

const svg = readFileSync('resources/icon.svg', 'utf8');
const temp = mkdtempSync(join(tmpdir(), 'ccg-icons-'));
const main = join(temp, 'main.cjs');
writeFileSync(
  main,
  "const { app, BrowserWindow } = require('electron');" +
    "app.whenReady().then(() => new BrowserWindow({ show: false }).loadURL('data:text/html,'));",
);
const app = await _electron.launch({ args: [main, `--user-data-dir=${temp}`] });

/** ICO com imagens PNG dentro, aceito pelo Windows Vista em diante. */
function toIco(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const at = 6 + 16 * index;
    header.writeUInt8(size % 256, at);
    header.writeUInt8(size % 256, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

/** No macOS o desenho ocupa cerca de 80% do quadro, como os outros ícones do Dock. */
async function macIcon(source, size) {
  const url = await page.evaluate(
    async ({ source, size }) => {
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const drawn = Math.round(size * 0.805);
      const margin = (size - drawn) / 2;
      // O desenho vetorial é ampliado sem perder nitidez.
      image.width = image.height = drawn;
      canvas.getContext('2d').drawImage(image, margin, margin, drawn, drawn);
      return canvas.toDataURL('image/png');
    },
    { source, size },
  );
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}

let page;

try {
  page = await app.firstWindow();
  for (const theme of THEMES) {
    const painted = TINTED.reduce(
      (text, color) => text.replaceAll(color, recolor(color, theme)),
      svg,
    );
    const urls = await page.evaluate(
      async ({ source, sizes }) => {
        const image = new Image();
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
        await image.decode();
        return sizes.map((size) => {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = size;
          canvas.getContext('2d').drawImage(image, 0, 0, size, size);
          return canvas.toDataURL('image/png');
        });
      },
      { source: painted, sizes: SIZES },
    );
    const images = urls.map((url, i) => ({
      size: SIZES[i],
      data: Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'),
    }));
    writeFileSync(`resources/icons/${theme}.png`, images.at(-1).data);
    writeFileSync(`resources/icons/${theme}.dock.png`, await macIcon(painted, 256));
    // O instalador do macOS exige pelo menos 512 px.
    if (theme === 'roxo') writeFileSync('resources/icon-mac.png', await macIcon(painted, 1024));
    writeFileSync(`resources/icons/${theme}.ico`, toIco(images));
    console.log(theme);
  }
} finally {
  await app.close();
  rmSync(temp, { recursive: true, force: true });
}
