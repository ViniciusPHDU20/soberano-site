# soberano-site

Página pública e endpoint de instalação do Soberano.

Estático puro: HTML, um CSS, capturas reais em WebP e um script bash. Sem framework, sem build,
sem fonte remota, sem CDN, sem backend. Custo de hospedagem: zero.

## Estrutura

```
.
├── CNAME          # domínio do GitHub Pages
├── .nojekyll      # desliga o Jekyll; serve tudo verbatim, inclusive o arquivo "install"
├── install        # bootstrap bash servido em https://ia-soberano-games.com.br/install
├── index.html
├── engenharia.html
├── 404.html
├── robots.txt
└── assets/
    ├── app.css
    └── shots/*.webp
```

## O arquivo `install`

É o único arquivo que merece cuidado. Ele **não contém lógica de instalação** —
só confere o terreno, baixa a tag e entrega para o `install.sh` do repositório.
Todo o corpo vive em `main()` e reanexa `</dev/tty` antes do `exec` para que
`curl -fsSL https://ia-soberano-games.com.br/install | bash` funcione direto no
TTY em `bash`, `zsh`, `fish` (CachyOS) e `sh`, mantendo a TUI `dialog` interativa.

O topo do arquivo tem dois pinos:

- `TAG_PADRAO` — a versão publicada.
- `COMMIT_PIN` — o commit exato daquela tag. Depois do checkout, o bootstrap
  compara `git rev-parse HEAD` com esse hash e recusa rodar se a tag tiver sido
  movida no servidor.

Antes de pedir sudo, ele também recusa um `SOBERANO_DIR` que seja repositório de
outra origem. Sem isso, um `~/dotfiles` antigo poderia entregar um `install.sh`
estranho.

O `index.html` publica o sha256 do próprio `install` ao lado do comando. Para
conferir depois de baixar:

```bash
curl -fsSL https://ia-soberano-games.com.br/install | sha256sum
```

Para publicar uma versão nova: mova a tag no repositório de dotfiles, atualize
`TAG_PADRAO` e `COMMIT_PIN`, rode `sha256sum install`, atualize o hash no
`index.html` e faça commit dos dois arquivos juntos.

## Segurança

- Nenhum segredo, API key, cookie, `localStorage` ou formulário entra neste repositório.
- O código de página roda localmente; apenas o beacon público sem cookies do Cloudflare Web Analytics (`static.cloudflareinsights.com` / `cloudflareinsights.com`) é autorizado na CSP.
- O GitHub Pages não permite cabeçalhos HTTP próprios (HSTS, `X-Frame-Options`);
  o que dá para fixar no HTML está fixado (CSP e `referrer`).
- Push usa deploy key por repositório, não token de conta.

## DNS

| Tipo | Nome | Valor |
|---|---|---|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| CNAME | `www` | `viniciusphdu20.github.io` |

No GitHub: **Settings → Pages → Deploy from a branch → main / (root)** e
**Enforce HTTPS** ligado.

## Licença

O instalador e o texto da página seguem a licença MIT do repositório principal:
<https://github.com/ViniciusPHDU20/soberano/blob/main/LICENSE>

As capturas de tela mostram wallpapers de terceiros; eles não estão cobertos pela MIT.

## Custo

| Item | Custo |
|---|---|
| GitHub Pages (repo público) | R$ 0 |
| Certificado HTTPS | R$ 0 |
| Domínio | o que você já paga |
| Backend / banco / CDN | não existe |

Limites do Pages: 1 GB por repositório, 100 GB/mês de banda, 10 builds por hora.
O site inteiro tem ~2 MB e cada visita carrega ~1,5 MB de imagem.
