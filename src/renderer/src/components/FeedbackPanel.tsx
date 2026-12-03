import { useState } from 'react';
import { errorMessage } from '../errors';

export function FeedbackPanel() {
  const [message, setMessage] = useState<string | null>(null);

  async function run(action: () => Promise<void>, done: string) {
    try {
      await action();
      setMessage(done);
    } catch (error) {
      console.error(errorMessage(error));
      setMessage('A operação não pôde ser concluída.');
    }
  }

  const open = (kind: 'idea' | 'problem') =>
    void run(() => window.ccg.feedback.open(kind), 'Abrimos a página no seu navegador.');

  return (
    <div className="setting feedback">
      <h2>Sugestões e problemas</h2>
      <p className="muted">
        Os botões abrem o GitHub no navegador (precisa de uma conta) com a versão do app e do
        sistema já escritas. Nada é enviado sem você confirmar lá. Sem conta, copie os dados e mande
        no grupo da CCG. Não escreva senhas.
      </p>
      <div className="actions">
        <button type="button" className="button primary" onClick={() => open('idea')}>
          Enviar sugestão
        </button>
        <button type="button" className="button" onClick={() => open('problem')}>
          Relatar problema
        </button>
        <button
          type="button"
          className="button ghost"
          onClick={() => void run(() => window.ccg.feedback.copy(), 'Dados copiados.')}
        >
          Copiar dados do app
        </button>
      </div>
      {message && (
        <p className="muted" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
