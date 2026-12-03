/** Instalação do pacote do Arch. Só usa o Node, para poder ser testada sem o Electron. */
import { execFile } from 'node:child_process';

export type InstallResult = 'installed' | 'cancelled' | 'failed';

export type Runner = (
  command: string,
  args: string[],
  done: (code: number, output: string) => void,
) => void;

const run: Runner = (command, args, done) => {
  execFile(command, args, { maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
    const code = !error ? 0 : typeof error.code === 'number' ? error.code : -1;
    done(code, `${stdout}${stderr}${code === -1 ? String(error) : ''}`.trim());
  });
};

/** Código do pkexec quando a pessoa fecha a janela de senha. */
const DISMISSED = 126;

/**
 * O próprio sistema pede a senha (polkit); o app nunca a vê. Só `pacman -U`: sincronizar a lista de
 * pacotes sem atualizar o sistema inteiro deixa o Arch num estado sem suporte.
 */
export function installPacman(
  file: string,
  runner: Runner = run,
): Promise<{ result: InstallResult; output: string }> {
  if (!file.startsWith('/') || !file.endsWith('.pacman')) {
    return Promise.resolve({ result: 'failed', output: 'arquivo inesperado' });
  }
  return new Promise((resolve) => {
    runner(
      'pkexec',
      ['--disable-internal-agent', '/usr/bin/pacman', '-U', '--noconfirm', file],
      (code, output) => {
        const result = code === 0 ? 'installed' : code === DISMISSED ? 'cancelled' : 'failed';
        resolve({ result, output });
      },
    );
  });
}

/** O mesmo passo para fazer à mão, quando o sistema não consegue pedir a senha. */
export const manualCommand = (file: string): string =>
  `sudo pacman -U '${file.replaceAll("'", `'\\''`)}'`;
