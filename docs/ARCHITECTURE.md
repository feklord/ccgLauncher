# Arquitetura do ccgLauncher

Decisões tomadas nas Etapas 1 a 3. Atualize este arquivo quando uma decisão mudar.

## Stack

- **Electron** + **electron-vite** (build de main, preload e renderer num só lugar)
- **React** + **TypeScript strict** no renderer
- **Playwright** controlando o Electron para testes end-to-end
- **ESLint** + **Prettier**

Sem SQLite por enquanto: biblioteca e configurações cabem num arquivo JSON com
escrita atômica (Etapa 2). Reavaliar só se surgir necessidade real de consultas.

## Processos

| Camada   | Pode                                        | Não pode                              |
| -------- | ------------------------------------------- | ------------------------------------- |
| main     | Node, disco, janelas, sessões, IPC          | Confiar em dados vindos do renderer   |
| preload  | Expor funções fixas via `contextBridge`     | Expor `ipcRenderer` ou `invoke` livre |
| renderer | UI React, chamar `window.ccg.*`             | Node, `require`, `process`            |
| jogos    | Rodar a página do jogo na própria partition | Qualquer acesso ao IPC do app         |

## Segurança da janela principal

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webviewTag: false`
- CSP no `index.html`: só scripts do próprio app
- `will-navigate` bloqueia sair da UI; links http(s) vão para o navegador padrão
- `setWindowOpenHandler` nega todo popup na janela privilegiada
- Todo handler IPC chama `assertTrustedSender`: só a URL da própria UI é aceita
- Instância única (`requestSingleInstanceLock`)

## Biblioteca (Etapa 2)

- `src/shared/library.ts`: modelo e validação, usados pela UI e **revalidados no main**.
- `src/main/library-store.ts`: grava `userData/library.json` (com `version`) de forma atômica.
- Arquivo ilegível ou de versão desconhecida é renomeado para `library.json.corrompido-<data>` e
  a UI avisa. Erro de leitura (permissão etc.) impede o app de abrir, para não sobrescrever nada.
- Ícones: o main abre o seletor de arquivo, reduz a imagem para 128 px e devolve um data URL PNG.
  A UI não carrega imagens remotas (CSP `img-src 'self' data:`).
- A URL salva ainda não é carregada: na Etapa 3 ela só poderá abrir numa view de jogo isolada.

## Sessões de jogo (Etapa 3)

- Cada sessão aberta é um **`WebContentsView`** criado por `src/main/session-manager.ts`.
  (`<webview>` é desencorajado pelo Electron e `BrowserView` está depreciado.)
- Partition `persist:session-<uuid>`. O UUID é gerado uma vez e salvo em `sessions.json`;
  **nunca** derivar do nome, senão renomear perde o login.
- A view é desenhada **por cima** do HTML. A UI informa o retângulo (`GameArea`) e a tira da tela
  sempre que precisa mostrar um diálogo, um erro ou outra seção.
- Views de jogo não recebem preload; `sandbox`, `contextIsolation`, sem Node.
- `backgroundThrottling: false`: sessões escondidas continuam rodando, ao custo de CPU.
- Navegação só http(s). Popups com janela própria (OAuth) abrem na mesma partition; links em
  nova aba para outra origem vão para o navegador padrão.
- Permissões negadas por padrão (liberadas: copiar para a área de transferência e tela cheia).
  Downloads cancelados.
- Antes de sair, o app grava cookies e local storage (`flush`).
- Fechar = destrói a view, mantém os dados. Excluir = limpa o armazenamento e marca a pasta em
  `pendingDelete`; ela é apagada na abertura seguinte (no Windows fica presa enquanto o app roda).
- O user-agent é o padrão do Electron.

## Reabertura ao iniciar

`sessions.json` guarda quais sessões estão abertas e a última mostrada; só **Fechar** (ou excluir)
tira uma sessão da lista, encerrar o app não. A preferência fica em `settings.json`
(`open` é o padrão, `last` ou `none`).

## Testes

Os testes de sessão usam um jogo falso em um servidor local; não dependem de sites de terceiros.
Login em jogos reais é verificado manualmente.

## Riscos conhecidos

- **Login Google em navegador embutido** pode ser bloqueado pelo Google. Testar cedo com os jogos-alvo.
- **Abas em segundo plano** sofrem throttling de timers no Chromium; avaliar `backgroundThrottling: false` por sessão.
- **Memória:** cada sessão é um processo de renderização (~150–300 MB).

## Jogo de referência para testes manuais

- PokeIdle — https://pokeidle.io/app
