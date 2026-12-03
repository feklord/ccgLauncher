import {
  DEFAULT_SETTINGS,
  isCloseAction,
  isMemoryMode,
  isRestoreMode,
  type Settings,
} from '../shared/settings';
import { isHibernateMinutes } from '../shared/hibernate';
import { isThemeName } from '../shared/theme';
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
    return isRestoreMode(mode) ? this.save({ restore: mode }) : this.get();
  }

  setCloseAction(action: unknown): Settings {
    return isCloseAction(action)
      ? this.save({ closeAction: action, closeChosen: true })
      : this.get();
  }

  setAutoRecover(value: unknown): Settings {
    return typeof value === 'boolean' ? this.save({ autoRecover: value }) : this.get();
  }

  setMemoryMode(mode: unknown): Settings {
    return isMemoryMode(mode) ? this.save({ memoryMode: mode }) : this.get();
  }

  setHibernate(minutes: unknown): Settings {
    return isHibernateMinutes(minutes) ? this.save({ hibernateMinutes: minutes }) : this.get();
  }

  setTheme(theme: unknown): Settings {
    return isThemeName(theme) ? this.save({ theme }) : this.get();
  }

  private save(change: Partial<Settings>): Settings {
    const next = { ...this.settings, ...change };
    writeJsonAtomic(this.path, { version: FILE_VERSION, ...next });
    this.settings = next;
    return this.get();
  }
}

function parseSettings(raw: unknown): Settings {
  const data = raw as Partial<Record<keyof Settings | 'version', unknown>>;
  if (data.version !== FILE_VERSION || !isRestoreMode(data.restore)) {
    throw new Error('Formato de configurações desconhecido');
  }
  return {
    restore: data.restore,
    // Campos novos: arquivos gravados antes deles continuam válidos.
    closeAction: isCloseAction(data.closeAction) ? data.closeAction : DEFAULT_SETTINGS.closeAction,
    closeChosen: data.closeChosen === true,
    theme: isThemeName(data.theme) ? data.theme : DEFAULT_SETTINGS.theme,
    hibernateMinutes: isHibernateMinutes(data.hibernateMinutes)
      ? data.hibernateMinutes
      : DEFAULT_SETTINGS.hibernateMinutes,
    memoryMode: isMemoryMode(data.memoryMode) ? data.memoryMode : DEFAULT_SETTINGS.memoryMode,
    autoRecover:
      typeof data.autoRecover === 'boolean' ? data.autoRecover : DEFAULT_SETTINGS.autoRecover,
  };
}
