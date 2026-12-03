import { useState } from 'react';
import type { BackupResponse } from '../../../shared/ipc';
import { errorMessage } from '../errors';

export function BackupPanel() {
  const [result, setResult] = useState<BackupResponse | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<BackupResponse>) {
    setBusy(true);
    setResult(null);
    try {
      setResult(await action());
    } catch (error) {
      console.error(errorMessage(error));
      setResult({ status: 'error', message: 'A operação não pôde ser concluída.' });
    }
    setBusy(false);
  }

  return (
    <div className="setting">
      <h2>Backup da biblioteca</h2>
      <p>Guarda os jogos, os nomes das sessões e os grupos num arquivo.</p>
      <p className="muted">
        Logins, senhas e cookies <strong>não</strong> entram no arquivo: depois de restaurar, entre
        nas contas de novo. Restaurar só acrescenta; nada do que existe é apagado.
      </p>
      <div className="actions">
        <button
          type="button"
          className="button primary"
          disabled={busy}
          onClick={() => void run(() => window.ccg.backup.save())}
        >
          Salvar backup
        </button>
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => void run(() => window.ccg.backup.restore())}
        >
          Restaurar backup
        </button>
      </div>
      {result && result.status !== 'cancelled' && (
        <p className={result.status === 'error' ? 'error' : 'muted'} role="status">
          {result.message}
        </p>
      )}
    </div>
  );
}
