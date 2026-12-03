# Como instalar o ccgLauncher

Baixe **um** arquivo da lista **Assets** da versão mais recente:

| Seu sistema                | Arquivo                         |
| -------------------------- | ------------------------------- |
| Windows 10 ou 11           | `ccgLauncher-Setup-….exe`       |
| Arch Linux e derivados     | `ccgLauncher-…-x64.pacman`      |
| Outras distribuições Linux | `ccgLauncher-…-x86_64.AppImage` |

Os outros arquivos (`latest….yml`, `.blockmap` e "Source code") não precisam ser baixados.

## Windows

1. Execute o `.exe`.
2. Como o instalador não tem assinatura digital, o Windows mostra "O Windows protegeu o computador".
   Clique em **Mais informações** > **Executar assim mesmo**. Faça isso só com arquivos baixados desta
   página.
3. O app cria um atalho na área de trabalho.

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

Da versão 0.6.0 em diante, no Windows e no AppImage o app baixa as versões novas sozinho e mostra um
botão verde para reiniciar. No Arch ele avisa, e você instala o `.pacman` novo.

Para sair de uma versão anterior à 0.6.0, feche o app (ícone da vaquinha > **Sair**) e instale a nova
por cima. Biblioteca, sessões e logins são mantidos.

## Primeiros passos

1. Em **Biblioteca**, clique em **Adicionar PokeIdle** ou **Adicionar jogo**.
2. Clique em **Abrir**, crie uma sessão e faça login dentro do jogo.

Os logins ficam salvos só no seu computador.

Todos os botões e soluções de problemas estão no
[manual de utilização](https://github.com/feklord/ccgLauncher/blob/main/docs/MANUAL.md).
