interface Props {
  hasGames: boolean;
  onAppearance: () => void;
  onRestore: () => void;
}

const STEPS = [
  { title: 'Adicione um jogo', text: 'Nome e endereço. O ícone o app busca sozinho.' },
  {
    title: 'Abra uma sessão',
    text: 'Clique em Abrir no jogo e faça login na página dele. Cada sessão é uma conta.',
  },
  {
    title: 'Deixe do seu jeito',
    text: 'Abra mais sessões, junte em grupos e escolha a cor do app.',
  },
];

/** Primeiros passos, mostrados até a primeira sessão existir. */
export function Guide({ hasGames, onAppearance, onRestore }: Props) {
  const current = hasGames ? 1 : 0;
  return (
    <div className="guide">
      <h2>Primeiros passos</h2>
      <ol>
        {STEPS.map((step, index) => (
          <li
            key={step.title}
            className={index === current ? 'current' : index < current ? 'done' : undefined}
            aria-current={index === current ? 'step' : undefined}
          >
            <strong>{step.title}</strong>
            <span className="muted">{step.text}</span>
          </li>
        ))}
      </ol>
      <div className="actions">
        <button type="button" className="button ghost" onClick={onAppearance}>
          Escolher a cor
        </button>
        <button type="button" className="button ghost" onClick={onRestore}>
          Já tenho um backup
        </button>
      </div>
    </div>
  );
}
