// Roda no macOS do GitHub: baixa (de um arquivo local) o .zip recém-gerado, troca um .app instalado
// numa pasta temporária pelo caminho que o app usa e confere que a versão trocada abre.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron } from '@playwright/test';
import { download, macAsset, replaceBlocker, swapBundle } from '../src/main/mac-install.ts';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const name = `ccgLauncher-${version}-${process.arch}.zip`;
const content = readFileSync(resolve('dist', name));
const sha512 = createHash('sha512').update(content).digest('base64');
const asset = macAsset([{ url: name, sha512, size: content.length }], process.arch);
if (!asset) throw new Error(`nome inesperado: ${name}`);

const folder = mkdtempSync(join(tmpdir(), 'ccg-mac-'));
const extract = (zip, target) => void execFileSync('/usr/bin/ditto', ['-x', '-k', zip, target]);
// A "instalação antiga": o próprio pacote, marcado para dar para ver que foi trocado.
extract(resolve('dist', name), folder);
const bundle = join(folder, 'ccgLauncher.app');
const mark = join(bundle, 'Contents', 'instalacao-antiga');
writeFileSync(mark, '');

const zip = join(folder, 'updates', name);
await download('local', zip, asset, async () => new Response(content));
if ((await replaceBlocker(bundle)) !== null) throw new Error('a troca foi bloqueada');
await swapBundle(zip, bundle, async (file, target) => extract(file, target));
if (existsSync(mark)) throw new Error('o app antigo continua no lugar');
execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', bundle], { stdio: 'inherit' });

const app = await _electron.launch({
  executablePath: join(bundle, 'Contents', 'MacOS', 'ccgLauncher'),
  args: [`--user-data-dir=${join(folder, 'perfil')}`],
});
const window = await app.firstWindow();
await window.getByRole('heading', { name: 'Biblioteca' }).waitFor();
const running = await app.evaluate(({ app }) => app.getVersion());
await app.close();
if (running !== version) throw new Error(`abriu a versao ${running}`);
console.log(`troca do app no macOS conferida (${version}, ${process.arch})`);
