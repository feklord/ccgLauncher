# ccgLauncher

Launcher desktop para jogos idle e browser games, com várias sessões isoladas por jogo.

> Status: **Etapas 1 (Fundação), 2 (Biblioteca) e 3 (Sessões)** concluídas. Próxima: Etapa 4 (Estabilidade).

## Requisitos

- Windows 10+ (macOS/Linux devem funcionar, mas não são testados no MVP)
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

## Sessões

- Na Biblioteca, **Abrir** cria uma sessão nova (com nome opcional) ou reabre uma existente.
- Cada sessão tem cookies, local storage e cache próprios: dá para usar contas diferentes do mesmo jogo.
- Sessões abertas continuam rodando em segundo plano enquanto o app estiver aberto.
- Ao iniciar, o app reabre as sessões que estavam abertas. Em **Configurações** dá para escolher
  reabrir só a última usada ou nenhuma.
- **Expandir jogo** recolhe o menu e a lista de sessões; **Mostrar menu** volta. A escolha é lembrada.
- **Fechar** libera a memória e mantém o login. **Excluir** apaga a sessão e os dados dela.
- Remover um jogo da biblioteca também exclui as sessões dele.
- Os metadados ficam em `%APPDATA%\ccgLauncher\sessions.json`; os dados de navegação, em
  `%APPDATA%\ccgLauncher\Partitions\`.

### Limitações conhecidas

- Sites que guardam o login só em cookie temporário (que expira ao fechar o navegador) pedirão login
  de novo após reiniciar o app.
- O Google pode recusar login em navegadores embutidos.
- Downloads, câmera, microfone, localização e notificações dos jogos estão bloqueados.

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
tests/         Testes Playwright (unit/ e e2e/)
docs/          Decisões de arquitetura
```

Veja [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) para as decisões técnicas.
