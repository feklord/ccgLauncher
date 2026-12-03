import { useEffect, useState } from 'react';
import {
  CLOSE_ACTIONS,
  MEMORY_MODES,
  RESTORE_MODES,
  type CloseAction,
  type MemoryMode,
  type RestoreMode,
  type Settings,
} from '../../../shared/settings';
import { errorMessage } from '../errors';
import { ChoiceSetting } from './ChoiceSetting';

const RESTORE: Record<RestoreMode, { label: string; hint: string }> = {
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

const CLOSE: Record<CloseAction, { label: string; hint: string }> = {
  tray: {
    label: 'Continuar rodando na bandeja do sistema',
    hint: 'As sessões seguem abertas. Alguns jogos ainda podem pausar se dependerem da tela.',
  },
  quit: { label: 'Encerrar o app', hint: 'Fecha todas as sessões. Os logins continuam salvos.' },
};

const RECOVER_VALUES = ['on', 'off'] as const;

const RECOVER: Record<(typeof RECOVER_VALUES)[number], { label: string; hint: string }> = {
  on: {
    label: 'Tentar de novo automaticamente',
    hint: 'Quando o jogo não carrega ou a sessão trava. Após três travamentos seguidos, para.',
  },
  off: { label: 'Só quando eu pedir', hint: 'A sessão fica com o aviso até você clicar.' },
};

const MEMORY: Record<MemoryMode, { label: string; hint: string }> = {
  performance: {
    label: 'Desempenho',
    hint: 'Usa mais memória. Escolha se algum jogo ficar lento ou engasgar.',
  },
  balanced: {
    label: 'Equilibrado (recomendado)',
    hint: 'Gasta bem menos memória com a imagem fluida. Tarefas pesadas do jogo podem demorar mais.',
  },
  saver: {
    label: 'Economia máxima',
    hint: 'Usa o mínimo de memória, mas as animações ficam visivelmente menos fluidas.',
  },
};

export function Preferences({ section }: { section: 'general' | 'memory' | 'stability' }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [activeMemory, setActiveMemory] = useState<MemoryMode | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    window.ccg.settings
      .get()
      .then((result) => {
        if (!alive) return;
        setSettings(result.settings);
        setActiveMemory(result.activeMemoryMode);
        setWarning(result.warning);
      })
      .catch((error: unknown) => alive && setFailure(errorMessage(error)));
    return () => {
      alive = false;
    };
  }, []);

  async function save(change: () => Promise<Settings>) {
    setFailure(null);
    try {
      setSettings(await change());
    } catch (error) {
      console.error(errorMessage(error));
      setFailure('Não foi possível salvar a configuração.');
    }
  }

  return (
    <>
      {warning && <p className="warning">{warning}</p>}
      {failure && (
        <p className="error" role="alert">
          {failure}
        </p>
      )}
      {section === 'general' ? (
        <>
          <ChoiceSetting
            title="Ao iniciar o app"
            name="restore"
            values={RESTORE_MODES}
            options={RESTORE}
            selected={settings?.restore ?? null}
            onChoose={(mode) => void save(() => window.ccg.settings.setRestore(mode))}
          />
          <ChoiceSetting
            title="Ao fechar a janela"
            name="close"
            values={CLOSE_ACTIONS}
            options={CLOSE}
            selected={settings?.closeAction ?? null}
            onChoose={(action) => void save(() => window.ccg.settings.setCloseAction(action))}
          />
          <p className="setting">
            <button type="button" className="button danger" onClick={() => void window.ccg.quit()}>
              Encerrar ccgLauncher
            </button>
          </p>
        </>
      ) : section === 'memory' ? (
        <>
          <ChoiceSetting
            title="Uso de memória"
            name="memory"
            values={MEMORY_MODES}
            options={MEMORY}
            selected={settings?.memoryMode ?? null}
            onChoose={(mode) => void save(() => window.ccg.settings.setMemoryMode(mode))}
          />
          {settings && activeMemory && settings.memoryMode !== activeMemory && (
            <div className="setting" role="status">
              <p className="warning">
                A mudança vale depois de reiniciar. Os logins continuam salvos.
              </p>
              <button
                type="button"
                className="button primary"
                onClick={() => void window.ccg.restart()}
              >
                Reiniciar agora
              </button>
            </div>
          )}
          <p className="muted">
            Cada sessão aberta é um jogo inteiro rodando. Fechar as que você não usa é o que mais
            libera memória.
          </p>
        </>
      ) : (
        <>
          <ChoiceSetting
            title="Quando uma sessão falha"
            name="recover"
            values={RECOVER_VALUES}
            options={RECOVER}
            selected={settings ? (settings.autoRecover ? 'on' : 'off') : null}
            onChoose={(value) =>
              void save(() => window.ccg.settings.setAutoRecover(value === 'on'))
            }
          />
          <div className="setting">
            <p className="muted">
              Os registros ajudam a investigar falhas. Não guardam senhas nem endereços completos.
            </p>
            <button type="button" className="button" onClick={() => void window.ccg.openLogs()}>
              Abrir pasta de registros
            </button>
          </div>
        </>
      )}
    </>
  );
}
