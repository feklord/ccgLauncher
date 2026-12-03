# Como instalar o ccgLauncher

Baixe **um** arquivo da lista **Assets** da versão mais recente:

| Seu sistema                | Arquivo                         |
| -------------------------- | ------------------------------- |
| Windows 10 ou 11           | `ccgLauncher-Setup-….exe`       |
| Mac com chip Apple (M1…)   | `ccgLauncher-…-arm64.dmg`       |
| Mac com processador Intel  | `ccgLauncher-…-x64.dmg`         |
| Arch Linux e derivados     | `ccgLauncher-…-x64.pacman`      |
| Outras distribuições Linux | `ccgLauncher-…-x86_64.AppImage` |

Os outros arquivos (`.zip`, `latest….yml`, `.blockmap` e "Source code") não precisam ser baixados.

## Windows

1. Execute o `.exe`.
2. Como o instalador não tem assinatura digital, o Windows mostra "O Windows protegeu o computador".
   Clique em **Mais informações** > **Executar assim mesmo**. Faça isso só com arquivos baixados desta
   página.
3. O app cria um atalho na área de trabalho.

## macOS (experimental)

Esta versão ainda não foi testada num Mac por uma pessoa.

1. Abra o `.dmg` e arraste o **ccgLauncher** para a pasta **Aplicativos**.
2. Abra o app. Como ele não é assinado pela Apple, o macOS bloqueia na primeira vez.
3. Vá em **Ajustes do Sistema** > **Privacidade e Segurança**, role até o aviso sobre o ccgLauncher
   e clique em **Abrir Mesmo Assim**. Faça isso só com arquivos baixados desta página.

Se o macOS disser que o app está danificado, rode no Terminal e abra de novo:

```bash
xattr -dr com.apple.quarantine /Applications/ccgLauncher.app
```

## Arch Linux

Na pasta onde está o arquivo:

```bash
sudo pacman -U ccgLauncher-*-x64.pacman
```

Depois abra **ccgLauncher** pelo menu de aplicativos.

## AppImage

Precisa do FUSE 2 (no Arch: `sudo pacman -S fuse2`).

```bash
chmod +x ccgLauncher-*-x86_64.AppImage
./ccgLauncher-*-x86_64.AppImage
```

## Atualizar

O app baixa as versões novas sozinho e mostra um botão verde **Atualizar**: um clique instala e
reabre. No Arch o sistema pede sua senha.

No Arch, quem está numa versão anterior à 0.9.0 instala o `.pacman` novo à mão uma última vez, com o
mesmo comando acima.

Para sair de uma versão anterior à 0.6.0, feche o app (ícone da vaquinha > **Sair**) e instale a nova
por cima. Biblioteca, sessões e logins são mantidos.

## Primeiros passos

1. Em **Biblioteca**, clique em **Adicionar PokeIdle** ou **Adicionar jogo**.
2. Clique em **Abrir**, crie uma sessão e faça login dentro do jogo.

Os logins ficam salvos só no seu computador.

Todos os botões e soluções de problemas estão no
[manual de utilização](https://github.com/feklord/ccgLauncher/blob/main/docs/MANUAL.md).
