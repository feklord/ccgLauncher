# Manual do ccgLauncher

Vale para a versão **0.7.1**.

O ccgLauncher abre jogos idle e de navegador em um só app, com várias contas ao mesmo tempo.

- [Instalar e atualizar](#instalar-e-atualizar)
- [Primeiros passos](#primeiros-passos)
- [Conhecendo a tela](#conhecendo-a-tela)
- [Biblioteca de jogos](#biblioteca-de-jogos)
- [Sessões](#sessões)
- [Abas e atalhos](#abas-e-atalhos)
- [Botões de cada sessão](#botões-de-cada-sessão)
- [Botões do topo](#botões-do-topo)
- [Fechar, bandeja e notificações](#fechar-bandeja-e-notificações)
- [Configurações](#configurações)
- [Usar menos memória](#usar-menos-memória)
- [Problemas comuns](#problemas-comuns)
- [Seus dados](#seus-dados)

## Instalar e atualizar

Baixe em [Releases](https://github.com/feklord/ccgLauncher/releases/latest) e siga o
[guia de instalação](INSTALAR.md) (Windows, Arch Linux e AppImage).

### Atualização automática

A partir da versão 0.6.0:

- **Windows e AppImage:** o app procura versões novas ao abrir e a cada 30 minutos (4 horas na 0.7.0 e anteriores), mesmo na bandeja, e baixa sozinho.
  Quando está pronta, aparece o botão verde **Atualizar** (na 0.7.0 ele fica na barra da esquerda; nas
  seguintes, no topo, ao lado dos botões da janela). Nas versões com o botão no topo, um clique já
  reinicia e atualiza. Se não clicar, ela é instalada quando você sair do app pela bandeja
  (**Sair**).
- **Arch (`.pacman`):** o app só avisa. O botão verde abre a página de download; instale com
  `sudo pacman -U`.
- Para verificar na hora: **Configurações** > **Sobre** > **Procurar atualizações**.

Quem está na **0.5.0 ou anterior** precisa instalar a nova versão à mão uma última vez: saia pelo
ícone da bandeja (**Sair**) e instale por cima. Biblioteca, sessões e logins são mantidos.

## Primeiros passos

1. Abra a **Biblioteca** e clique em **Adicionar jogo** (ou **Adicionar PokeIdle**, se a biblioteca
   estiver vazia).
2. Clique em **Abrir**, dê um nome à sessão se quiser e clique em **Nova sessão**.
3. Faça login dentro do jogo. O login fica salvo naquela sessão.

![Janela para abrir ou criar uma sessão](img/abrir-sessao.png)

Para jogar com outra conta, crie outra sessão com o botão **+** ao lado das abas.

## Conhecendo a tela

![Quatro sessões em grade](img/sessoes.png)

- **Barra da esquerda:** **Sessões**, **Biblioteca**, um atalho para cada jogo (a bolinha verde indica
  que está rodando), **Novo jogo** (**+**) e **Configurações** (embaixo).
- **Topo:** uma aba por sessão, como num navegador. Para mover a janela, arraste um espaço vazio do
  topo; dois cliques maximizam.
- **Painéis:** cada sessão tem o seu, com uma barra de botões. Pare o mouse sobre um botão para ver o
  nome dele.

A bolinha de cada sessão mostra o estado: verde (aberta), amarela (carregando), vermelha (com
problema) ou vazia (fechada).

## Biblioteca de jogos

![Biblioteca](img/biblioteca.png)

| Ação        | O que acontece                                                        |
| ----------- | --------------------------------------------------------------------- |
| **Abrir**   | Cria uma sessão nova ou reabre uma que já existe                      |
| **Editar**  | Muda nome, endereço, ícone e a permissão de notificações              |
| **Remover** | Tira o jogo da biblioteca e **exclui as sessões dele, com os logins** |

- O endereço precisa ser `https://` ou `http://`. Sem nada na frente, o app completa com `https://`.
- Sem ícone escolhido, o app usa o do próprio site quando uma sessão carrega. Você também pode
  escolher um arquivo PNG ou JPG de até 5 MB.

## Sessões

Cada sessão é como um navegador separado: tem login, cookies e cache próprios. Por isso dá para usar
várias contas do mesmo jogo.

- Sessões abertas continuam rodando enquanto o app estiver aberto, mesmo fora da tela.
- A grade mostra 2, 4, 6 ou 9 sessões por tela. Clique numa aba para ir à página dela.
- **Fechar** libera memória e mantém o login. **Excluir** apaga a sessão e os dados dela.

## Abas e atalhos

Disponível a partir da versão 0.7.0.

- **Fechar:** o **×** da aba (ou o botão do meio do mouse) desliga a sessão e libera memória. O login
  continua salvo e a aba fica apagada: clique nela e em **Abrir sessão** para voltar. Fechar não é
  excluir.
- **Reordenar:** arraste uma aba até o lugar de outra. A ordem é lembrada e vale também para a grade.

| Atalho                                  | O que faz                      |
| --------------------------------------- | ------------------------------ |
| **Ctrl + 1** a **Ctrl + 8**             | Vai para a aba daquela posição |
| **Ctrl + 9**                            | Vai para a última aba          |
| **Ctrl + Tab** / **Ctrl + Shift + Tab** | Próxima aba / aba anterior     |
| **Ctrl + W**                            | Fecha a sessão atual           |

Os atalhos funcionam mesmo quando você está digitando dentro do jogo, e por isso essas combinações não
chegam a ele. Depois de usar um atalho, clique no jogo antes de usar outras teclas nele.

## Botões de cada sessão

| Botão            | Para que serve                                              |
| ---------------- | ----------------------------------------------------------- |
| **−** / **+**    | Diminui ou aumenta o zoom (50% a 200%)                      |
| Porcentagem      | Volta ao zoom padrão                                        |
| **Recarregar**   | Recarrega o jogo                                            |
| **Silenciar**    | Tira ou devolve o som desta sessão                          |
| **Minimizar**    | Tira da grade **sem parar**; a aba traz de volta            |
| **Ampliar**      | Mostra só esta sessão (**Voltar à grade** desfaz)           |
| **Renomear**     | Muda o nome da sessão                                       |
| **Limpar dados** | Limpa o cache (mantém o login) ou apaga tudo (sai da conta) |
| **Fechar**       | Encerra a sessão; o login continua salvo                    |
| **Excluir**      | Apaga a sessão e o login. Não dá para desfazer              |

Em painéis estreitos, o zoom e a memória ficam escondidos. Amplie a sessão para vê-los.

## Botões do topo

| Botão                                | Para que serve                           |
| ------------------------------------ | ---------------------------------------- |
| **+**                                | Cria ou reabre uma sessão                |
| Número em **MB**                     | Memória aproximada que o app está usando |
| **Sessões por tela**                 | Tamanho da grade                         |
| **Ver uma** / **Ver em grade**       | Alterna entre uma sessão e a grade       |
| **Silenciar todas**                  | Tira ou devolve o som de todas           |
| **Recarregar todas**                 | Recarrega todas as sessões abertas       |
| **Expandir jogo** / **Mostrar menu** | Esconde ou mostra a barra da esquerda    |

## Fechar, bandeja e notificações

- Na primeira vez que você fecha a janela, o app pergunta se deve **minimizar para a bandeja** ou
  **fechar**. Dá para mudar depois em **Configurações**.
- Na bandeja (perto do relógio), as sessões continuam rodando. Clique no ícone da vaquinha para
  voltar; botão direito > **Sair** encerra de vez.
- Continuar rodando não garante progresso se o jogo depender de a tela estar visível ou cair a
  conexão.
- O app avisa quando uma sessão para e precisa de você, e alguns jogos mandam avisos próprios. Para
  desligar: **Biblioteca** > **Editar** > desmarque **Permitir notificações deste jogo**.

## Configurações

![Configurações](img/configuracoes.png)

| Seção            | Opções                                                                         |
| ---------------- | ------------------------------------------------------------------------------ |
| **Geral**        | O que reabrir ao iniciar; o que o **X** faz; **Encerrar ccgLauncher**          |
| **Memória**      | Quanto o app economiza de RAM (veja [Usar menos memória](#usar-menos-memória)) |
| **Estabilidade** | Tentar de novo sozinho quando uma sessão falha; **Abrir pasta de registros**   |
| **Sobre**        | Versão do app e atualizações                                                   |

## Usar menos memória

![Configurações de memória](img/memoria.png)

Em **Configurações** > **Memória**. A mudança vale depois de
clicar em **Reiniciar agora**.

| Modo                     | Memória\*       | Como fica o jogo                                  |
| ------------------------ | --------------- | ------------------------------------------------- |
| **Desempenho**           | cerca de 2,3 GB | Tudo no máximo                                    |
| **Equilibrado** (padrão) | 1,5 a 1,6 GB    | Imagem fluida; tarefas pesadas podem demorar mais |
| **Economia máxima**      | cerca de 1,3 GB | Animações menos fluidas (cerca de 20 quadros/s)   |

\* Medido com quatro sessões na tela de login do PokeIdle. Dentro do jogo, e em outros computadores,
os números mudam.

Para economizar mais, **feche** as sessões que não está usando: cada uma é um jogo inteiro rodando.

## Problemas comuns

| Problema                         | O que fazer                                                                                |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| O jogo não carregou              | O app tenta de novo em 5, 15, 30 e depois a cada 60 segundos. Confira a internet           |
| A sessão travou                  | Ela recarrega sozinha. Depois de três travamentos seguidos, clique em **Tentar novamente** |
| O jogo parou com a página aberta | O app não percebe esse caso: clique em **Recarregar**                                      |
| Página antiga ou quebrada        | **Limpar dados** > **Limpar o cache**                                                      |
| Pede login de novo               | Alguns sites encerram o login quando o app fecha                                           |
| Login com Google recusado        | O Google pode bloquear navegadores embutidos; use o login do próprio jogo, se houver       |
| "Confirme que é humano"          | Clique você mesmo                                                                          |
| Computador lento                 | **Feche** sessões que não está usando ou mostre menos por tela                             |
| Download, câmera ou microfone    | Ficam bloqueados nos jogos, de propósito                                                   |
| Windows "protegeu o computador"  | **Mais informações** > **Executar assim mesmo**, só com arquivo baixado da página oficial  |

**Pedir ajuda:** em **Configurações** > **Estabilidade** > **Abrir pasta de registros**, envie o
arquivo `ccglauncher.log`. Ele tem datas, mensagens de erro, códigos internos das sessões e, no
máximo, o domínio dos sites. Não contém senhas.

## Seus dados

Tudo fica só no seu computador:

- Windows: `%APPDATA%\ccgLauncher`
- Linux: `~/.config/ccgLauncher`

O ccgLauncher não lê nem envia suas senhas. Cada jogo é um site de terceiros: confira as regras dele
antes de usar várias contas.
