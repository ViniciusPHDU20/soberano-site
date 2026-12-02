# soberano-site

Página pública e endpoint de instalação do Soberano.

Estático puro: HTML, um CSS, onze WebP e um script bash. Sem framework, sem build,
sem fonte remota, sem CDN, sem backend. Custo de hospedagem: zero.

## Estrutura

```
.
├── CNAME          # domínio do GitHub Pages (gerado pelo configure.sh)
├── .nojekyll      # desliga o Jekyll; serve tudo verbatim, inclusive o arquivo "install"
├── install        # bootstrap bash servido em https://SEU-DOMINIO/install
├── index.html
├── 404.html
├── robots.txt
├── configure.sh
└── assets/
    ├── app.css
    └── shots/*.webp
```

## Configurar

```bash
./configure.sh soberano.space seu-usuario-github
```

Isso substitui os dois marcadores de exemplo em `index.html`, `install` e neste
README, e cria o `CNAME`. O script imprime os registros de DNS no final.

## Publicar

```bash
git init -b main
git add -A
git commit -m "site: versão inicial"
git remote add origin https://github.com/SEU-USUARIO/soberano-site.git
git push -u origin main
```

No GitHub: **Settings → Pages → Deploy from a branch → main / (root)**.

Depois de o DNS propagar, **Settings → Pages → Custom domain** e marque
**Enforce HTTPS**. O certificado é emitido sozinho em até 24 h.

## DNS

| Tipo | Nome | Valor |
|---|---|---|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| CNAME | `www` | `SEU-USUARIO.github.io` |

## O arquivo `install`

É o único arquivo que merece cuidado. Ele **não contém lógica de instalação** —
só confere o terreno, baixa a tag e entrega para o `install.sh` do repositório.

Se um dia precisar de um `if` novo ali, ele provavelmente pertence ao `install.sh`.
Dois instaladores divergem, e um deles passa a mentir.

Para publicar uma versão nova, troque `TAG="v1.0.0"` no topo do arquivo `install`
e faça commit. Nada mais.

## Regra deste repositório

Aqui só entra coisa pública: HTML, CSS, imagens, scripts que qualquer um pode ler.

**Nunca** entra: chave SSH, token de API, `.env`, credencial de serviço, configuração
pessoal de máquina, caminho absoluto de `/home/<usuário>`, e-mail privado.

Se um arquivo precisa de um segredo para funcionar, ele não pertence a este site.

## Licença

Ainda não definida. Enquanto não houver um `LICENSE`, o conteúdo é tecnicamente
"todos os direitos reservados" — o que impede fork, empacotamento e uso por
terceiros. Para um projeto público, escolha uma antes de divulgar:

- **GPL-3.0** — igual ao ML4W; quem distribuir derivado precisa abrir o código.
- **MIT** — máxima liberdade, sem exigência de reciprocidade.

## Custo

| Item | Custo |
|---|---|
| GitHub Pages (repo público) | R$ 0 |
| Certificado HTTPS | R$ 0 |
| Domínio | o que você já paga |
| Backend / banco / CDN | não existe |

Limites do Pages: 1 GB por repositório, 100 GB/mês de banda, 10 builds por hora.
O site inteiro tem ~2 MB e cada visita carrega ~1,5 MB de imagem.
