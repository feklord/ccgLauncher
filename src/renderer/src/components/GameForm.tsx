import { useState, type FormEvent } from 'react';
import {
  NAME_MAX,
  URL_MAX,
  checkGameUrl,
  validateGameInput,
  type FieldErrors,
  type Game,
  type GameInput,
} from '../../../shared/library';
import { errorMessage } from '../errors';
import { GameIcon } from './GameIcon';
import { Modal } from './Modal';

interface Props {
  /** null = novo jogo. */
  game: Game | null;
  onSaved: (games: Game[]) => void;
  onClose: () => void;
}

export function GameForm({ game, onSaved, onClose }: Props) {
  const [values, setValues] = useState<GameInput>({
    name: game?.name ?? '',
    url: game?.url ?? '',
    icon: game?.icon ?? null,
    notifications: game?.notifications ?? true,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const url = checkGameUrl(values.url);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(null);
    const local = validateGameInput(values);
    if (!local.ok) {
      setErrors(local.errors);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const response = game
        ? await window.ccg.library.update(game.id, local.value)
        : await window.ccg.library.add(local.value);
      if (response.ok) {
        onSaved(response.games);
        return;
      }
      setErrors(response.errors);
      setFailure(response.message ?? null);
    } catch (error) {
      setFailure(errorMessage(error));
    }
    setSaving(false);
  }

  async function chooseIcon() {
    try {
      const response = await window.ccg.library.pickIcon();
      if (response.status === 'picked') {
        setValues((v) => ({ ...v, icon: response.icon }));
        setErrors((e) => ({ ...e, icon: undefined }));
      } else if (response.status === 'error') {
        setErrors((e) => ({ ...e, icon: response.message }));
      }
    } catch (error) {
      setErrors((e) => ({ ...e, icon: errorMessage(error) }));
    }
  }

  return (
    <Modal title={game ? 'Editar jogo' : 'Adicionar jogo'} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} noValidate>
        <label>
          Nome
          <input
            autoFocus
            value={values.name}
            maxLength={NAME_MAX}
            aria-invalid={Boolean(errors.name)}
            onChange={(e) => setValues({ ...values, name: e.target.value })}
          />
        </label>
        {errors.name && <p className="error">{errors.name}</p>}

        <label>
          Endereço (URL)
          <input
            value={values.url}
            maxLength={URL_MAX}
            placeholder="https://exemplo.com/jogo"
            spellCheck={false}
            aria-invalid={Boolean(errors.url)}
            onChange={(e) => setValues({ ...values, url: e.target.value })}
          />
        </label>
        {errors.url && <p className="error">{errors.url}</p>}
        {url.ok && url.insecure && (
          <p className="warning">Endereço sem HTTPS: a conexão não é criptografada.</p>
        )}

        <div className="icon-field">
          <GameIcon name={values.name} icon={values.icon} />
          <button type="button" className="button" onClick={() => void chooseIcon()}>
            Escolher ícone…
          </button>
          {values.icon && (
            <button
              type="button"
              className="button ghost"
              onClick={() => setValues({ ...values, icon: null })}
            >
              Remover ícone
            </button>
          )}
        </div>
        {errors.icon && <p className="error">{errors.icon}</p>}

        <label className="check">
          <input
            type="checkbox"
            checked={values.notifications}
            onChange={(e) => setValues({ ...values, notifications: e.target.checked })}
          />
          Permitir notificações deste jogo
        </label>
        <p className="muted">Vale para os avisos do jogo e para quando uma sessão dele parar.</p>

        {failure && (
          <p className="error" role="alert">
            {failure}
          </p>
        )}

        <div className="actions">
          <button type="button" className="button ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="button primary" disabled={saving}>
            Salvar
          </button>
        </div>
      </form>
    </Modal>
  );
}
