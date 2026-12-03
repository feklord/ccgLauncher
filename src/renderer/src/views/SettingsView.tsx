import { useEffect, useState } from 'react';
import type { AppInfo } from '../../../shared/ipc';
import { RestoreSetting } from '../components/RestoreSetting';

type State =
  { status: 'loading' } | { status: 'ready'; info: AppInfo } | { status: 'error'; message: string };

export function SettingsView() {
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
    <section>
      <h1>Configurações</h1>
      <RestoreSetting />
      <h2>Sobre</h2>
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
    </section>
  );
}
