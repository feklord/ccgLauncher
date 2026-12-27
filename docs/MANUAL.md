# Manual do ccgLauncher

Vale para a versão **0.11.0**.

O ccgLauncher abre jogos idle e de navegador em um só app, com várias contas ao mesmo tempo.

- [Instalar e atualizar](#instalar-e-atualizar)
- [Primeiros passos](#primeiros-passos)
- [Conhecendo a tela](#conhecendo-a-tela)
- [Biblioteca de jogos](#biblioteca-de-jogos)
- [Sessões](#sessões)
- [Painel e detalhes da conta](#painel-e-detalhes-da-conta)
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
[guia de instalação](INSTALAR.md) (Windows, macOS, Arch Linux e AppImage).

### Atualização automática

A partir da versão 0.6.0:

- **Windows e AppImage:** o app procura versões novas ao abrir e a cada 30 minutos (4 horas na 0.7.0 e anteriores), mesmo na bandeja, e baixa sozinho.
  Quando está pronta, aparece o botão verde **Atualizar** (na 0.7.0 ele fica na barra da esquerda; nas
  seguintes, no topo, ao lado dos botões da janela). Nas versões com o botão no topo, um clique já
  reinicia e atualiza. Se não clicar, ela é instalada quando você sair do app pela bandeja
  (**Sair**).
- **Arch (`.pacman`), da 0.9.0 em diante:** o app baixa sozinho e o botão **Atualizar** instala. O
  sistema abre a janela de senha dele (polkit); o app não vê a senha. Se o seu ambiente não tiver
  quem peça a senha, aparece o comando para copiar e rodar no terminal.
- **macOS (experimental):** o app baixa sozinho e o botão **Atualizar** troca o app e reabre. Ele
  precisa estar na pasta **Aplicativos**.
- No Arch e no macOS, nada é instalado sem o clique, nem ao sair do app.
- Para verificar na hora: **Configurações** > **Sobre** > **Procurar atualizações**.

Quem está na **0.5.0 ou anterior** precisa instalar a nova versão à mão uma última vez: saia pelo
ícone da bandeja (**Sair**) e instale por cima. Biblioteca, sessões e logins são mantidos.

## Primeiros passos

Enquanto não houver nenhuma sessão, a Biblioteca mostra um guia com estes passos; ele some depois
da primeira.

1. Abra a **Biblioteca** e clique em **Adicionar jogo** (ou **Adicionar PokeIdle**, se a biblioteca
   estiver vazia).
2. Clique em **Abrir**, dê um nome à sessão se quiser e clique em **Nova sessão**.
3. Faça login dentro do jogo. O login fica salvo naquela sessão.

![Janela para abrir ou criar uma sessão](img/abrir-sessao.png)

Para jogar com outra conta, crie outra sessão com o botão **+** ao lado das abas.

## Conhecendo a tela

![Quatro sessões em grade](img/sessoes.png)

- **Barra da esquerda:** **Sessões**, **Biblioteca**, cada jogo com as suas contas (o número mostra
  quantas estão ligadas), **Nova conta**, **Novo jogo** e **Configurações** (embaixo). Clique numa
  conta para ir até ela; a seta ao lado do jogo recolhe a lista.
- **Topo:** o nome do jogo e os botões. No modo de uma sessão por vez (**Ver uma**) ou com a barra
  escondida aparecem as abas, como num navegador. Para mover a janela, arraste um espaço vazio do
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
- A grade mostra 2, 4, 6 ou 9 sessões por tela. Clique numa conta, na barra da esquerda, para ir à
  página dela.
- **Fechar** libera memória e mantém o login. **Excluir** apaga a sessão e os dados dela.

## Painel e detalhes da conta

Disponível a partir da versão 0.11.0.

### Painel

O botão **Painel**, no topo, troca as telas dos jogos por uma visão geral. Os jogos continuam
rodando.

![Painel com os totais e um cartão por conta](img/painel.png)

- **Em cima:** contas ligadas, quantas precisam de atenção, tempo ligado hoje (somando as contas),
  quedas de hoje, memória e processador.
- **Um cartão por conta:** miniatura da tela, estado, tempo ligado hoje, memória, processador e
  quedas. **Ver** leva até ela.
- **Ligar todas** e **Desligar todas** valem para as contas de um jogo.

As miniaturas ficam só na memória do computador enquanto o app está aberto; não são gravadas nem
enviadas.

### Detalhes da conta

O botão **Detalhes da conta**, no topo, mostra à direita a conta escolhida. Em janelas com 1500 px
de largura ou mais ele começa aberto.

![Painel de detalhes ao lado da grade](img/painel-da-conta.png)

- **Recarregar**, **Som**, **Focar** (só esta conta na tela) e **Desligar** / **Ligar**.
- **Consumo:** memória e processador, com um gráfico dos últimos 2 minutos.
- **Histórico desta conta:** quando caiu (o jogo não abriu ou a página travou) e quando voltou.

### Quedas e tempo ligado

- Quando uma conta cai e volta sem você fazer nada, aparece o aviso **voltou sozinha** na barra da
  esquerda; com a janela em segundo plano, também o aviso do sistema (se as notificações do jogo
  estiverem ligadas).
- O tempo ligado e as quedas zeram a cada dia. O histórico guarda os últimos 20 registros por conta.
- O app percebe quando a página não abre ou trava. Ele **não** percebe quando o jogo perde a conexão
  com o servidor e a página continua aberta.

## Abas e atalhos

Disponível a partir da versão 0.7.0.

Da versão 0.11.0 em diante, as abas aparecem no modo **Ver uma** e com a barra da esquerda
escondida (**Expandir jogo**). Os atalhos do teclado valem sempre.

Com muitas abas numa janela pequena, role a faixa com a roda do mouse para ver as outras.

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

No macOS, **Command** também funciona no lugar do **Ctrl** (para trocar de aba com Tab, use Ctrl).

Os atalhos funcionam mesmo quando você está digitando dentro do jogo, e por isso essas combinações não
chegam a ele. Depois de usar um atalho, clique no jogo antes de usar outras teclas nele.

## Botões de cada sessão

| Botão            | Para que serve                                              |
| ---------------- | ----------------------------------------------------------- |
| **−** / **+**    | Diminui ou aumenta o zoom (50% a 200%)                      |
| Porcentagem      | Volta ao zoom padrão                                        |
| **Recarregar**   | Recarrega o jogo                                            |
| **Silenciar**    | Tira ou devolve o som desta sessão                          |
| Barrinha de som  | Volume desta sessão, de 0 a 100%                            |
| **Minimizar**    | Tira da grade **sem parar**; a aba traz de volta            |
| **Ampliar**      | Mostra só esta sessão (**Voltar à grade** desfaz)           |
| **Renomear**     | Muda o nome da sessão                                       |
| **Limpar dados** | Limpa o cache (mantém o login) ou apaga tudo (sai da conta) |
| **Fechar**       | Encerra a sessão; o login continua salvo                    |
| **Excluir**      | Apaga a sessão e o login. Não dá para desfazer              |

Em painéis estreitos, o zoom e a memória ficam escondidos. Amplie a sessão para vê-los.

### Volume de cada sessão

Disponível a partir da versão 0.10.0.

Arraste a barrinha à direita do alto-falante, no alto de cada tela. Vale só para aquela sessão, é
lembrado e entra no backup. Em telas estreitas, passe o mouse no alto-falante para a barrinha
aparecer. O alto-falante continua silenciando.

- Na primeira vez que você baixar o volume de uma sessão já aberta, aparece **aplicar**, que
  recarrega o jogo. Depois disso, a mudança é na hora.
- Para isso o app coloca um pequeno controle de som dentro da página do jogo. Ele só mexe no som:
  não lê dados, não clica e não joga por você. Em 100%, numa sessão aberta assim, a página não é
  alterada.
- Alguns jogos podem não obedecer, por exemplo quando o som vem de um quadro de outro site. Confira
  também se as regras do jogo permitem alterar a página.

## Botões do topo

| Botão                                | Para que serve                           |
| ------------------------------------ | ---------------------------------------- |
| **+**                                | Cria ou reabre uma sessão                |
| **Grupos** (camadas)                 | Abre um conjunto de sessões num clique   |
| Número em **MB**                     | Memória aproximada que o app está usando |
| **Sessões por tela**                 | Tamanho da grade                         |
| **Painel**                           | Visão geral de todas as contas           |
| **Ver uma** / **Ver em grade**       | Alterna entre uma sessão e a grade       |
| **Detalhes da conta**                | Mostra ou esconde o painel da direita    |
| **Silenciar todas**                  | Tira ou devolve o som de todas           |
| **Recarregar todas**                 | Recarrega todas as sessões abertas       |
| **Expandir jogo** / **Mostrar menu** | Esconde ou mostra a barra da esquerda    |

## Fechar, bandeja e notificações

- Na primeira vez que você fecha a janela, o app pergunta se deve **minimizar para a bandeja** ou
  **fechar**. Dá para mudar depois em **Configurações**.
- Na bandeja (perto do relógio; no macOS, na barra de menus), as sessões continuam rodando. Clique no ícone da vaquinha para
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
| **Aparência**    | Cor do app e da vaquinha (veja [Cor do app](#cor-do-app))                      |
| **Memória**      | Quanto o app economiza de RAM (veja [Usar menos memória](#usar-menos-memória)) |
| **Estabilidade** | Tentar de novo sozinho quando uma sessão falha; **Abrir pasta de registros**   |
| **Backup**       | Salvar e restaurar a biblioteca (veja [Backup](#backup))                       |
| **Sobre**        | Versão, atualizações, sugestões e problemas                                    |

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

### Hibernação e memória livre

- **Hibernar sessões minimizadas** (Configurações > Memória, desligado de início): fecha a sessão que
  ficou minimizada por 15, 30 ou 60 minutos. O jogo **para** nela; o login continua salvo e a aba
  apagada reabre. Sessões visíveis nunca hibernam.
- Cerca de 35 segundos depois de você fechar a última sessão, o app solta a memória que guardava de
  reserva.
- O número em **MB** no topo é a memória própria do app. Se o computador tiver menos de 1 GB livre,
  ele fica amarelo e avisa (no macOS esse aviso não existe).

## Cor do app

Em **Configurações > Aparência** escolha entre roxo (padrão), azul, ciano, verde, laranja, vermelho,
rosa e cinza. Vale na hora, sem reiniciar. No Windows, o botão do app some da barra de tarefas por
cerca de um segundo e meio e volta com a nova cor.

A vaquinha muda junto: no topo do menu, na janela, na bandeja e nos atalhos da área de trabalho, do
menu Iniciar e fixados na barra de tarefas, além do botão do app aberto na barra de tarefas. O
Windows pode levar alguns instantes para redesenhar um atalho. O arquivo do instalador e o executável continuam com a vaquinha roxa. No Linux, o ícone do
menu só muda no pacote do Arch; no AppImage mudam a janela e a bandeja. No
macOS mudam o ícone no Dock, com o app aberto, e o da barra de menus.

## Grupos de sessões

1. Na tela de Sessões, clique no botão **Grupos** (camadas), ao lado do **+** das abas.
2. Marque as sessões, dê um nome e clique em **Salvar grupo**.
3. Clicar no nome do grupo abre as sessões dele e deixa só elas na tela. As outras ficam
   minimizadas e continuam rodando (a hibernação, se ligada, vale para elas).

Salvar com um nome que já existe substitui o grupo. Excluir um grupo não exclui sessões.

## Backup

Em **Configurações > Backup**, **Salvar backup** grava um arquivo com os jogos, os nomes e ajustes
das sessões e os grupos. **Logins, senhas e cookies não entram**: em outro computador, entre nas
contas de novo. **Restaurar backup** só acrescenta o que falta, sem apagar nada. O arquivo contém os
endereços dos jogos como você cadastrou.

## Sugestões e problemas

Em **Configurações > Sobre**, **Enviar sugestão** ou **Relatar problema** abre o GitHub no navegador
(precisa de conta) com a versão do app e do sistema já escritas; nada é enviado sem você confirmar.
**Copiar dados do app** copia essas informações para colar numa conversa. Não escreva senhas.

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
| macOS não deixa abrir o app      | Veja **macOS** no [guia de instalação](INSTALAR.md)                                        |
| Windows "protegeu o computador"  | **Mais informações** > **Executar assim mesmo**, só com arquivo baixado da página oficial  |

**Pedir ajuda:** em **Configurações** > **Estabilidade** > **Abrir pasta de registros**, envie o
arquivo `ccglauncher.log`. Ele tem datas, mensagens de erro, códigos internos das sessões e, no
máximo, o domínio dos sites. Não contém senhas.

## Seus dados

Tudo fica só no seu computador:

- Windows: `%APPDATA%\ccgLauncher`
- Linux: `~/.config/ccgLauncher`
- macOS: `~/Library/Application Support/ccgLauncher`

O ccgLauncher não lê nem envia suas senhas. Cada jogo é um site de terceiros: confira as regras dele
antes de usar várias contas.
