# Guia de uso do ccgLauncher

O topo funciona como o de um navegador: as sessões são abas na própria barra da janela. Para mover a
janela, arraste um espaço vazio dessa barra; dois cliques maximizam.

## Instalar

1. Execute `ccgLauncher-Setup-<versão>.exe`.
2. Se o Windows mostrar "O Windows protegeu o computador", clique em **Mais informações** e em
   **Executar assim mesmo**. Faça isso só com um instalador recebido de quem você conhece.
3. O app cria um atalho na área de trabalho.

## Primeiros passos

1. Em **Biblioteca**, clique em **Adicionar jogo** e informe o nome e o endereço.
2. Clique em **Abrir** e crie uma sessão.
3. Faça login dentro do jogo. O login fica salvo naquela sessão.

Para jogar com outra conta, crie outra sessão (botão **+** na tela de Sessões).

## Dia a dia

| Quero                             | Como                                         |
| --------------------------------- | -------------------------------------------- |
| Ver quatro contas ao mesmo tempo  | **Ver em grade**                             |
| Ver uma só                        | **Ampliar** no painel, ou **Ver uma**        |
| Dar mais espaço ao jogo           | **Expandir jogo** (**Mostrar menu** volta)   |
| Atualizar um jogo travado         | **Recarregar** no painel                     |
| Deixar o PC mais leve             | **Fechar** as sessões paradas (mantém login) |
| Apagar uma conta deste computador | **Excluir** a sessão                         |
| Deixar rodando sem a janela       | Fechar no **X**: o app vai para a bandeja    |
| Encerrar de verdade               | Botão direito no ícone da bandeja > **Sair** |

## Notificações

O app avisa quando uma sessão para e precisa de você; clique no aviso para ir até ela. Alguns jogos
também mandam avisos próprios. Para silenciar um jogo: **Biblioteca** > **Editar** e desmarque
**Permitir notificações deste jogo**.

## Som

O ícone de alto-falante no painel silencia aquela sessão. O do topo silencia ou libera todas.

## Zoom e limpeza

- **−** e **+** no painel mudam o tamanho do jogo; a porcentagem volta ao padrão.
- O ícone de vassoura limpa o cache (mantém o login) ou apaga tudo da sessão.

## Memória

No topo da tela de Sessões aparece quanto o app está usando, e cada painel mostra a parte da sua
sessão. São valores aproximados. Se o computador ficar lento, feche sessões.

## Quando algo dá errado

- **Não carregou** (sem internet, site fora do ar): o app tenta de novo sozinho, em 5, 15, 30 e
  depois a cada 60 segundos.
- **A sessão travou:** ela é recarregada sozinha. Depois de três travamentos seguidos o app para de
  insistir; clique em **Tentar novamente**.
- Para desligar as tentativas automáticas: **Configurações** > **Quando uma sessão falha**.
- **O jogo pede "Confirme que é humano":** clique você mesmo.
- **Pede login de novo:** alguns sites encerram o login quando o app é fechado.

O app só percebe falhas de carregamento e travamentos. Se o jogo ficar parado ou desconectado com a
página aberta, use **Recarregar**.

## Pedir ajuda

Em **Configurações** > **Abrir pasta de registros**, envie o arquivo `ccglauncher.log` a quem for
ajudar. Ele contém datas, mensagens de erro, códigos internos das sessões e, no máximo, o domínio
dos sites. Não contém senhas.
