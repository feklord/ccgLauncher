import { dialog, type BrowserWindow } from 'electron';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { buildBackup, parseBackup } from '../shared/backup';
import type { BackupResponse } from '../shared/ipc';
import type { LibraryStore } from './library-store';
import { restoreBackup } from './restore';
import type { SessionStore } from './session-store';

const MAX_BYTES = 20 * 1024 * 1024;
const FILTERS = [{ name: 'Backup do ccgLauncher', extensions: ['json'] }];

/** O caminho vem sempre do diálogo nativo: a interface não escolhe nem vê arquivos. */
export async function exportBackup(
  win: BrowserWindow,
  library: LibraryStore,
  store: SessionStore,
): Promise<BackupResponse> {
  const { filePath, canceled } = await dialog.showSaveDialog(win, {
    title: 'Salvar backup',
    defaultPath: `ccgLauncher-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: FILTERS,
  });
  if (canceled || !filePath) return { status: 'cancelled' };
  try {
    const backup = buildBackup(library.list(), store.list(), store.groups());
    writeFileSync(filePath, JSON.stringify(backup, null, 2));
    return { status: 'done', message: 'Backup salvo.' };
  } catch (error) {
    console.error('Falha ao salvar o backup', error);
    return { status: 'error', message: 'Não foi possível salvar o arquivo.' };
  }
}

export async function importBackup(
  win: BrowserWindow,
  library: LibraryStore,
  store: SessionStore,
): Promise<BackupResponse> {
  const { filePaths, canceled } = await dialog.showOpenDialog(win, {
    title: 'Restaurar backup',
    filters: FILTERS,
    properties: ['openFile'],
  });
  const path = filePaths[0];
  if (canceled || !path) return { status: 'cancelled' };
  try {
    if (statSync(path).size > MAX_BYTES) throw new Error('arquivo grande demais');
    const backup = parseBackup(JSON.parse(readFileSync(path, 'utf8')));
    if (!backup) throw new Error('formato desconhecido');
    const added = restoreBackup(backup, library, store);
    return {
      status: 'done',
      message: `Restaurado: ${added.games} jogo(s), ${added.sessions} sessão(ões) e ${added.groups} grupo(s) novos. Entre nas contas de novo.`,
    };
  } catch (error) {
    console.error('Falha ao restaurar o backup', error);
    return {
      status: 'error',
      message: 'Não foi possível restaurar: o arquivo não é um backup válido.',
    };
  }
}
