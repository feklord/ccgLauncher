# ccgLauncher

Launcher desktop para jogos idle e browser games, com várias sessões isoladas por jogo.

> Status: **Etapas 1 a 5** concluídas.

Para quem vai usar o app: **[baixar](https://github.com/feklord/ccgLauncher/releases/latest)** ·
[guia de instalação](docs/INSTALAR.md) · [manual de utilização](docs/MANUAL.md).

## Requisitos

- Windows 10+, Arch Linux e outras distribuições (AppImage); macOS é experimental
- Node.js 22 ou superior (testado com 24) e npm

## Executar localmente

```powershell
npm install
```

```powershell
npm run dev
```

Se o PowerShell disser que a execução de scripts está desabilitada, use `npm.cmd run dev`.

`npm run dev` abre o app com recarregamento automático: alterações na interface aparecem na hora, alterações no processo principal reiniciam o app.

## Biblioteca

- **Adicionar jogo:** informe nome e endereço. Sem `https://` na frente, ele é completado.
- Só endereços `https://` e `http://` são aceitos (`http://` mostra um aviso).
- **Ícone:** opcional, a partir de um arquivo PNG ou JPG de até 5 MB. Sem ícone, aparece a inicial do nome.
- Os dados ficam em `%APPDATA%\ccgLauncher\library.json`.

## Interface

A barra à esquerda leva às **Sessões**, à **Biblioteca** e às **Configurações**, e tem um atalho para
cada jogo (a bolinha verde indica que está rodando). As sessões ficam em abas no topo.

- **Sessões por tela:** 2, 4, 6 ou 9.
- **Zoom:** **−** e **+** em cada painel, lembrado por sessão; clique na porcentagem para voltar ao
  padrão. Em painéis muito estreitos o zoom e a memória ficam escondidos.
- **Ícones:** jogo sem ícone passa a usar o do próprio site na primeira vez que uma sessão carrega
  (PNG ou ICO; ícones SVG não são suportados). Um ícone escolhido por você não é trocado.
- **Som:** o alto-falante silencia uma sessão; o do topo, todas. A escolha é lembrada.
- **Minimizar:** tira a sessão da grade sem pará-la; clique na aba para trazer de volta.
- **Limpar dados:** limpar o cache (mantém o login) ou apagar tudo (sai da conta).
- Com a biblioteca vazia, **Adicionar PokeIdle** cadastra o jogo num clique.
- Na primeira vez que você fecha a janela, o app pergunta se deve minimizar ou encerrar.
- **Cores:** 8 paletas em Configurações > Aparência; a vaquinha acompanha.
- **Grupos, backup e hibernação:** veja o [manual](docs/MANUAL.md).

## Sessões

- Na Biblioteca, **Abrir** cria uma sessão nova (com nome opcional) ou reabre uma existente.
- Cada sessão tem cookies, local storage e cache próprios: dá para usar contas diferentes do mesmo jogo.
- Sessões abertas continuam rodando em segundo plano enquanto o app estiver aberto.
- Ao iniciar, o app reabre as sessões que estavam abertas. Em **Configurações** dá para escolher
  reabrir só a última usada ou nenhuma.
- As sessões abertas aparecem em **grade**, quatro por vez (ajustável); a aba escolhida define a
  página. Na grade o jogo é reduzido para caber.
- **Ampliar** (no painel) ou **Ver uma** mostra uma sessão só. O botão **+** cria outra sem sair da tela.
- **Expandir jogo** recolhe a barra lateral; **Mostrar menu** volta. As escolhas são lembradas.
- **Fechar** libera a memória e mantém o login. **Excluir** apaga a sessão e os dados dela.
- Remover um jogo da biblioteca também exclui as sessões dele.
- Os metadados ficam em `%APPDATA%\ccgLauncher\sessions.json`; os dados de navegação, em
  `%APPDATA%\ccgLauncher\Partitions\`.

## Estabilidade

- Sessão que não carrega ou trava é recarregada sozinha (dá para desligar em **Configurações**).
- A tela de Sessões mostra a memória aproximada do app e de cada sessão.
- Erros ficam em `%APPDATA%\ccgLauncher\logs\ccglauncher.log`.

## Notificações

- Cada jogo tem a opção **Permitir notificações deste jogo** (ligada por padrão).
- Ligada: o site do jogo pode mostrar notificações, e o app avisa quando uma sessão dele para e não vai
  se recuperar sozinha, se a janela não estiver em uso. Clicar no aviso abre a sessão.
- As notificações aparecem na versão instalada; em `npm run dev` o Windows pode não mostrá-las.

## Ícone

O ícone provisório (vaquinha) está em `resources/icon.png`. Para trocar, substitua o arquivo por um
PNG quadrado de 256 px ou mais. `resources/icon.svg` é o desenho original. As versões de cada cor em
`resources/icons/` são geradas dele com `node tools/make-icons.mjs`.

## Bandeja do sistema

- O **X** da janela esconde o app na bandeja (perto do relógio) e as sessões continuam rodando.
- Clique no ícone para reabrir. Botão direito > **Sair** encerra de vez.
- Em **Configurações** dá para fazer o X encerrar o app, ou encerrar pelo botão **Encerrar ccgLauncher**.
- Continuar rodando não garante progresso se o jogo depender de conexão ou de a tela estar visível.

### Limitações conhecidas

- Sites que guardam o login só em cookie temporário (que expira ao fechar o navegador) pedirão login
  de novo após reiniciar o app.
- O Google pode recusar login em navegadores embutidos.
- Downloads, câmera, microfone e localização dos jogos estão bloqueados.

## Instalador para Windows

```powershell
npm.cmd run dist
```

Gera `dist\ccgLauncher-Setup-<versão>.exe`. Quem recebe só precisa executar o arquivo; não precisa de
Node. A instalação é para o usuário atual, cria atalho na área de trabalho e não leva nenhum dado seu.

O instalador não tem assinatura digital: o Windows mostra "O Windows protegeu o computador"
(**Mais informações** > **Executar assim mesmo**). Desinstalar mantém biblioteca e logins em
`%APPDATA%\ccgLauncher`.

O app instalado e o `npm run dev` usam a mesma pasta de dados: feche um antes de abrir o outro.

## Publicar uma versão

Toda mudança que o usuário percebe atualiza o [manual](docs/MANUAL.md) (texto, versão e capturas em
`docs/img/`) no mesmo commit.

1. Atualize a versão (`npm version <x.y.z> --no-git-tag-version` e o teste que a confere) e faça o commit.
2. Envie a tag: `git tag v<x.y.z>` e `git push origin v<x.y.z>`.

Os apps instalados baixam a nova Release sozinhos, então só envie a tag quando a
versão estiver pronta para todos. Como não há assinatura digital, quem controlar a conta do GitHub
controla o que os usuários instalam: mantenha a verificação em duas etapas ligada.

O fluxo **Gerar instaladores** testa, monta o `.exe`, o `.pacman`, o `.AppImage` e o `.dmg`/`.zip` do
macOS, confere a atualização num Arch e num Mac e publica tudo em **Releases** com o
[guia de instalação](docs/INSTALAR.md). Os pacotes Linux precisam ser montados em Linux
(`npm run dist:linux`) e os do Mac num Mac (`npm run dist:mac`). Um ramo `ci-*` roda tudo isso sem
publicar.

## Pacotes para Linux

No Arch Linux:

```bash
sudo pacman -U ccgLauncher-<versão>-x64.pacman
```

Ou, sem instalar (o AppImage precisa do pacote `fuse2`):

```bash
chmod +x ccgLauncher-<versão>-x86_64.AppImage
./ccgLauncher-<versão>-x86_64.AppImage
```

Limitações no Linux: em ambientes sem área de bandeja (como o GNOME puro), abrir o app de novo traz a
janela de volta; ícones de site em formato `.ico` não são convertidos.

## Scripts

| Comando             | O que faz                                                |
| ------------------- | -------------------------------------------------------- |
| `npm run dev`       | App em modo desenvolvimento                              |
| `npm run build`     | Checagem de tipos + build de produção em `out/`          |
| `npm start`         | Abre o build de `out/` (rode `npm run build` antes)      |
| `npm run typecheck` | Só a checagem de tipos (TypeScript strict)               |
| `npm run lint`      | ESLint                                                   |
| `npm run format`    | Formata o código com Prettier                            |
| `npm test`          | Checagem de tipos, build e todos os testes               |
| `npm run test:unit` | Só os testes de validação e armazenamento                |
| `npm run test:e2e`  | Build + testes end-to-end com Playwright no app Electron |

Os testes usam um perfil temporário (`--user-data-dir`) e nunca tocam nos seus dados reais.

## Estrutura

```
src/
  main/        Processo principal (Node): janelas, IPC, segurança
  preload/     Ponte mínima e tipada exposta como window.ccg
  renderer/    Interface React (sem acesso ao Node)
  shared/      Tipos e nomes de canais IPC usados pelos três lados
tools/         Gerador dos ícones coloridos
tests/         Testes Playwright (unit/ e e2e/)
docs/          Decisões de arquitetura
```

Veja [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) para as decisões técnicas.
