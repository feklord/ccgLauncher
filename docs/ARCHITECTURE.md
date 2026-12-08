# Arquitetura do ccgLauncher

Decisões tomadas nas Etapas 1 a 5. Atualize este arquivo quando uma decisão mudar.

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
- Várias views podem estar visíveis (grade). Cada `GameArea` posiciona a sua; na grade, o zoom
  da página é reduzido por `fitZoom`.
- A view é desenhada **por cima** do HTML. A UI informa o retângulo (`GameArea`) e a tira da tela
  sempre que precisa mostrar um diálogo, um erro ou outra seção.
- Views de jogo não recebem a ponte do app: `sandbox`, `contextIsolation`, sem Node. A única exceção
  de preload é o volume, descrito abaixo.
- **Volume por sessão:** o Electron só silencia. Em sessões com volume abaixo de 100, o preload
  `game-audio.ts` é registrado na partition e aplica `installVolume` (`shared/audio.ts`) na página:
  ganho antes da saída da Web Audio e escala no volume de áudio/vídeo. Nada é exposto à página. O
  único canal de IPC atendido devolve um número. Não alcança quadros (iframes).
- `backgroundThrottling: false`: sessões escondidas continuam rodando, ao custo de CPU.
- Navegação só http(s). Popups com janela própria (OAuth) abrem na mesma partition; links em
  nova aba para outra origem vão para o navegador padrão.
- Permissões negadas por padrão (liberadas: copiar para a área de transferência, tela cheia e,
  conforme a opção do jogo, notificações).
  Downloads cancelados.
- Antes de sair, o app grava cookies e local storage (`flush`).
- Fechar = destrói a view, mantém os dados. Excluir = limpa o armazenamento e marca a pasta em
  `pendingDelete`; ela é apagada na abertura seguinte (no Windows fica presa enquanto o app roda).
- O user-agent é o padrão do Electron.

## Reabertura ao iniciar

`sessions.json` guarda quais sessões estão abertas e a última mostrada; só **Fechar** (ou excluir)
tira uma sessão da lista, encerrar o app não. A preferência fica em `settings.json`
(`open` é o padrão, `last` ou `none`).

## Bandeja (Etapa 5)

- `closeAction` (`tray` é o padrão) decide o X. Escondida, a janela mantém as views vivas.
- `before-quit` marca que é para sair de verdade; só então a janela fecha e as sessões são encerradas.
- Se o ícone da bandeja não puder ser criado, o X encerra o app (não há como reabrir sem ele).
- Janela, bandeja e interface usam `resources/icon.png`.

## Estabilidade (Etapa 4)

- `src/shared/recovery.ts` define as esperas: falha de carregamento insiste (5, 15, 30, 60 s…);
  travamento tenta 3 vezes (3, 10, 30 s) e para. A contagem de travamentos zera após 2 min estável.
  A opção `autoRecover` (ligada por padrão) fica em `settings.json`.
- Não há detecção de jogo desconectado com a página carregada.
- Memória: `app.getAppMetrics()` cruzado com o PID de cada view; a UI consulta a cada 5 s. A soma
  do conjunto de trabalho conta memória compartilhada mais de uma vez, então é aproximada.
- Não há "suspender" separado: **Fechar** já libera a memória e preserva o login.
- Registro (`src/main/logger.ts`): até 512 KB mais uma cópia anterior. Endereços são reduzidos à
  origem; nomes de sessão não são gravados. A UI só pode pedir para abrir a pasta, sem informar caminho.

## Notificações (Etapa 5)

- `Game.notifications` (ausente = ligado). A permissão é consultada a cada pedido, então a troca vale
  na hora, e só é concedida à origem do próprio jogo.
- Avisos do app saem de `src/main/notifications.ts`, quando uma falha não terá nova tentativa e a
  janela não está em foco. O clique envia `sessions:reveal` para a UI.
- A interface para addons pedirem notificações fica para a Etapa 6, junto com os addons.
- A exibição real do aviso no Windows não é coberta pelos testes automáticos.

## Interface

- A organização (barra estreita, abas no topo, barra por sessão) segue o padrão de launchers do
  gênero; código, ícones e estilos são próprios.
- Zoom: o fator final é o ajuste automático da grade vezes o zoom salvo em `sessions.json`.
- Limpar dados fecha a view antes, para a página não regravar o que está sendo apagado.
- A pergunta do primeiro X usa diálogo nativo, que aparece acima das views dos jogos
  (`closeChosen` em `settings.json`).

## Memória, cores e facilidades (0.8.0)

- Sem sessões abertas, o main pede ao Chromium que solte a memória de reserva
  (`Memory.simulatePressureNotification` pelo depurador da própria interface).
- Paletas derivadas do roxo por rotação de matiz (`shared/theme.ts`). O main repinta janela, bandeja
  e atalhos (`.lnk` no Windows; cópia do `.desktop` no pacote do Arch), só os que abrem o app.
- Grupos ficam em `sessions.json`. O backup não inclui partitions; a restauração valida o arquivo
  inteiro antes e só acrescenta. Caminhos vêm de diálogos nativos.
- Sugestões: a interface escolhe o tipo; o endereço é fixo e leva só versão do app e do sistema.

## Testes

Os testes de sessão usam um jogo falso em um servidor local; não dependem de sites de terceiros.
Login em jogos reais é verificado manualmente.

## Riscos conhecidos

- **Login Google em navegador embutido** pode ser bloqueado pelo Google. Testar cedo com os jogos-alvo.
- **Abas em segundo plano** sofrem throttling de timers no Chromium; avaliar `backgroundThrottling: false` por sessão.
- **Memória:** cada sessão é um processo de renderização (~150–300 MB).

## Jogo de referência para testes manuais

- PokeIdle — https://pokeidle.io/app

## Atualização

- `electron-updater` (única dependência de execução além do Electron e do React) cuida de baixar,
  conferir o SHA-512 e instalar; refazer isso à mão seria mais arriscado.
- Origem fixa: as Releases do repositório (`app-update.yml` gerado pelo electron-builder). A interface
  só pode consultar, pedir a instalação e abrir a página de download.
- Windows e AppImage: automático.
- `pacman`: a biblioteca baixa e confere; o clique chama `pkexec pacman -U`. Não usamos o instalador
  dela porque, se falha, ele roda `pacman -Sy` (atualização parcial, sem suporte no Arch).
- macOS: sem conta Apple Developer o atualizador do sistema não funciona. A biblioteca só consulta a
  versão; o app baixa o `.zip`, confere o SHA-512, troca o `.app` e reabre (`mac-install.ts`). O
  pacote leva assinatura local (`identity: '-'`). Assinar com a Apple permitiria voltar ao
  atualizador padrão e acabar com o aviso na primeira abertura.
- Nos dois últimos a instalação só acontece com o clique, nunca ao sair.
- Sem assinatura digital, a confiança vem do HTTPS e do controle da conta do GitHub.
