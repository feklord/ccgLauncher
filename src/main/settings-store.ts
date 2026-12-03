import { DEFAULT_SETTINGS, isRestoreMode, type Settings } from '../shared/settings';
import { readJsonSafe, writeJsonAtomic } from './json-file';

const FILE_VERSION = 1;

/** Preferências persistidas num arquivo JSON. Não depende do Electron. */
export class SettingsStore {
  private settings: Settings;
  readonly warning: string | null;

  constructor(private readonly path: string) {
    const loaded = readJsonSafe(path, 'configurações', parseSettings);
    this.settings = loaded.data ?? { ...DEFAULT_SETTINGS };
    this.warning = loaded.warning;
  }

  get(): Settings {
    return { ...this.settings };
  }

  /** Ignora valores desconhecidos e devolve o que ficou salvo. */
  setRestore(mode: unknown): Settings {
    if (isRestoreMode(mode)) {
      const next = { ...this.settings, restore: mode };
      writeJsonAtomic(this.path, { version: FILE_VERSION, ...next });
      this.settings = next;
    }
    return this.get();
  }
}

function parseSettings(raw: unknown): Settings {
  const data = raw as { version?: unknown; restore?: unknown };
  if (data.version !== FILE_VERSION || !isRestoreMode(data.restore)) {
    throw new Error('Formato de configurações desconhecido');
  }
  return { restore: data.restore };
}
