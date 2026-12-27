import { test, expect, _electron as electron, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Capturas do manual. Só roda quando CCG_SHOTS aponta uma pasta (no GitHub, com tela virtual):
 * usa um perfil temporário e um jogo de exemplo local, sem dados reais.
 */
const out = process.env['CCG_SHOTS'];

const PAGE = `<!doctype html><meta charset="utf-8"><title>Fazenda de exemplo</title>
<body style="margin:0;font:700 28px sans-serif;color:#fff;background:#1d4d3a">
<div style="padding:24px;background:#143528">Nível <span id="n">1</span> · Ouro <span id="o">0</span></div>
<div style="height:260px"></div>
<div style="margin:0 24px;height:26px;background:#0006"><div id="b" style="height:100%;background:#f5c542"></div></div>
<p style="padding:0 24px">Jogo de exemplo</p>
<script>let o=Math.floor(Math.random()*900);setInterval(()=>{o+=7;document.getElementById('o').textContent=o;
document.getElementById('n').textContent=1+Math.floor(o/300);document.getElementById('b').style.width=(o%300)/3+'%'},500)</script>`;

test.skip(!out, 'só para gerar as capturas');

test('capturas do manual', async () => {
  test.setTimeout(180_000);
  mkdirSync(out!, { recursive: true });
  const server = createServer((_req, res) => {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(PAGE);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const userData = mkdtempSync(join(tmpdir(), 'ccg-telas-'));
  const app = await electron.launch({ args: ['.', `--user-data-dir=${userData}`] });
  const isUi = (page: Page) => page.url().startsWith('file:');
  await app.firstWindow();
  await expect.poll(() => app.windows().some(isUi)).toBe(true);
  const win = app.windows().find(isUi)!;
  await win.locator('h1').waitFor({ state: 'attached' });
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]!.setBounds({ x: 0, y: 0, width: 1280, height: 800 }),
  );

  const shot = async (name: string) => {
    await win.waitForTimeout(1500);
    // A tela virtual inteira: inclui as páginas dos jogos, que não fazem parte da interface.
    execFileSync('import', ['-window', 'root', '-crop', '1280x800+0+0', join(out!, `${name}.png`)]);
  };
  const click = (name: string) => win.getByRole('button', { name, exact: true }).click();

  await click('Adicionar jogo');
  await win.getByLabel('Nome').fill('Fazenda (exemplo)');
  await win
    .getByLabel('Endereço (URL)')
    .fill(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
  await click('Salvar');
  await shot('biblioteca');

  await click('Abrir Fazenda (exemplo)');
  await shot('abrir-sessao');
  await win.getByLabel('Nome da nova sessão (opcional)').fill('Principal');
  await click('Nova sessão');
  for (const name of ['Alt Caverna', 'Alt Deserto', 'Alt Neve']) {
    await click('Nova conta em Fazenda (exemplo)');
    await win.getByLabel('Nome da nova sessão (opcional)').fill(name);
    await click('Nova sessão');
  }
  await win.waitForTimeout(6000);
  await shot('sessoes');
  await click('Detalhes da conta');
  await shot('painel-da-conta');
  await click('Painel');
  await win.waitForTimeout(12_000);
  await shot('painel');
  await click('Ver uma');
  await shot('foco');
  await click('Configurações');
  await shot('configuracoes');
  await click('Memória');
  await shot('memoria');

  await app.close();
  server.close();
  rmSync(userData, { recursive: true, force: true });
});
