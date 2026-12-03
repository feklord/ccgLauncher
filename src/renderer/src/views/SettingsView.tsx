import { useEffect, useState } from 'react';
import type { AppInfo } from '../../../shared/ipc';
import { Preferences } from '../components/Preferences';

const SECTIONS = [
  { id: 'general', label: 'Geral' },
  { id: 'memory', label: 'Memória' },
  { id: 'stability', label: 'Estabilidade' },
  { id: 'about', label: 'Sobre' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

export function SettingsView() {
  const [section, setSection] = useState<SectionId>('general');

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
              onClick={() => setSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="settings-body">
          {section === 'about' ? <About /> : <Preferences section={section} />}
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
