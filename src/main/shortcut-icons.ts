import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

interface Link {
  target: string;
  icon?: string;
  iconIndex?: number;
  appUserModelId?: string;
}

/** A parte do `shell` do Electron usada aqui; os testes passam uma falsa. */
export interface LinkApi<T extends Link> {
  readShortcutLink(path: string): T;
  writeShortcutLink(path: string, operation: 'update', details: T): boolean;
}

/**
 * Troca o ícone e a identidade dos atalhos do Windows que abrem este executável; os de outros
 * programas não são tocados. Devolve quantos mudaram.
 */
export function updateWindowsShortcuts<T extends Link>(
  links: LinkApi<T>,
  folders: string[],
  executable: string,
  icon: string,
  appId: string,
): number {
  let changed = 0;
  for (const folder of folders) {
    if (!existsSync(folder)) continue;
    for (const name of readdirSync(folder)) {
      if (!name.toLowerCase().endsWith('.lnk')) continue;
      const path = join(folder, name);
      try {
        const link = links.readShortcutLink(path);
        if (link.target.toLowerCase() !== executable.toLowerCase()) continue;
        if (link.icon?.toLowerCase() === icon.toLowerCase() && link.appUserModelId === appId) {
          continue;
        }
        if (
          links.writeShortcutLink(path, 'update', {
            target: link.target,
            icon,
            iconIndex: 0,
            appUserModelId: appId,
          } as T)
        )
          changed++;
      } catch {
        // Atalho ilegível ou protegido: segue para o próximo.
      }
    }
  }
  return changed;
}

const MARK = 'X-ccgLauncher-Theme=true';

/**
 * No Linux o menu lê arquivos .desktop; uma cópia na pasta do usuário vale mais que a do pacote.
 * `icon` null desfaz a cópia. Só apaga ou sobrescreve arquivos criados por nós.
 */
export function updateLinuxEntry(
  packaged: string,
  userFolder: string,
  name: string,
  icon: string | null,
): void {
  const target = join(userFolder, name);
  if (existsSync(target) && !readFileSync(target, 'utf8').includes(MARK)) return;
  if (!icon || !existsSync(packaged)) {
    rmSync(target, { force: true });
    return;
  }
  const entry = readFileSync(packaged, 'utf8')
    .replace(/^Icon=.*$/m, () => `Icon=${icon}`)
    .replace(/^\[Desktop Entry\]$/m, `[Desktop Entry]\n${MARK}`);
  mkdirSync(userFolder, { recursive: true });
  writeFileSync(target, entry);
}
