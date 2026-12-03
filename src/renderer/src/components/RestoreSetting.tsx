import { useEffect, useState } from 'react';
import { RESTORE_MODES, type RestoreMode } from '../../../shared/settings';
import { errorMessage } from '../errors';

const OPTIONS: Record<RestoreMode, { label: string; hint: string }> = {
  open: {
    label: 'Reabrir as sessões que estavam abertas',
    hint: 'Volta tudo como estava. Com muitas sessões, inicia mais devagar e usa mais memória.',
  },
  last: {
    label: 'Reabrir só a última sessão usada',
    hint: 'Inicia mais leve; as outras ficam a um clique.',
  },
  none: { label: 'Não reabrir nada', hint: 'O app começa na Biblioteca.' },
};

export function RestoreSetting() {
  const [mode, setMode] = useState<RestoreMode | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    window.ccg.settings
      .get()
      .then((result) => {
        if (!alive) return;
        setMode(result.settings.restore);
        setWarning(result.warning);
      })
      .catch((error: unknown) => alive && setFailure(errorMessage(error)));
    return () => {
      alive = false;
    };
  }, []);

  async function choose(next: RestoreMode) {
    setFailure(null);
    try {
      setMode((await window.ccg.settings.setRestore(next)).restore);
    } catch (error) {
      console.error(errorMessage(error));
      setFailure('Não foi possível salvar a configuração.');
    }
  }

  return (
    <fieldset className="setting" disabled={mode === null}>
      <legend>Ao iniciar o app</legend>
      {warning && <p className="warning">{warning}</p>}
      {RESTORE_MODES.map((value) => (
        <label key={value}>
          <input
            type="radio"
            name="restore"
            checked={mode === value}
            onChange={() => void choose(value)}
          />
          <span>
            {OPTIONS[value].label}
            <small className="muted">{OPTIONS[value].hint}</small>
          </span>
        </label>
      ))}
      {failure && (
        <p className="error" role="alert">
          {failure}
        </p>
      )}
    </fieldset>
  );
}
