import { useEffect, useState } from 'react';
import type { AppInfo } from '../../../shared/ipc';
import type { UpdateState } from '../../../shared/update';
import { BackupPanel } from '../components/BackupPanel';
import { FeedbackPanel } from '../components/FeedbackPanel';
import { Preferences } from '../components/Preferences';
import { UpdatePanel } from '../components/UpdatePanel';

const SECTIONS = [
  { id: 'general', label: 'Geral' },
  { id: 'appearance', label: 'Aparência' },
  { id: 'memory', label: 'Memória' },
  { id: 'stability', label: 'Estabilidade' },
  { id: 'backup', label: 'Backup' },
  { id: 'about', label: 'Sobre' },
] as const;

export type SectionId = (typeof SECTIONS)[number]['id'];

interface Props {
  section: SectionId;
  onSection: (section: SectionId) => void;
  updates: UpdateState | null;
}

export function SettingsView({ section, onSection, updates }: Props) {
  return (
    <section>
      <h1>Configurações</h1>
      <div className="settings-layout">
        <div className="settings-menu" role="group" aria-label="Seções">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === section ? 'settings-item active' : 'settings-item'}
              aria-pressed={item.id === section}
              onClick={() => onSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="settings-body">
          {section === 'about' ? (
            <>
              <About />
              <UpdatePanel state={updates} />
              <FeedbackPanel />
            </>
          ) : section === 'backup' ? (
            <BackupPanel />
          ) : (
            <Preferences section={section} />
          )}
        </div>
      </div>
    </section>
  );
}

type State =
  { status: 'loading' } | { status: 'ready'; info: AppInfo } | { status: 'error'; message: string };

function About() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    window.ccg
      .getAppInfo()
      .then((info) => alive && setState({ status: 'ready', info }))
      .catch(
        (err: unknown) =>
          alive &&
          setState({ status: 'error', message: err instanceof Error ? err.message : String(err) }),
      );
    return () => {
      alive = false;
    };
  }, []);

  return (
    <>
      <p>
        <strong>ccgLauncher</strong> · Crazy Cow Gaming
      </p>
      {state.status === 'loading' && <p className="muted">Carregando…</p>}
      {state.status === 'error' && <p className="error">Erro: {state.message}</p>}
      {state.status === 'ready' && (
        <dl className="info-list" data-testid="app-info">
          <dt>Versão</dt>
          <dd>{state.info.version}</dd>
          <dt>Plataforma</dt>
          <dd>{state.info.platform}</dd>
          <dt>Electron</dt>
          <dd>{state.info.electron}</dd>
          <dt>Chromium</dt>
          <dd>{state.info.chrome}</dd>
        </dl>
      )}
    </>
  );
}
