#!/usr/bin/env bash
# ==============================================================================
# Preenche domínio e usuário do GitHub nos arquivos do site.
#
#   ./configure.sh soberano.space viniciusphdu
#
# Roda uma vez. Depois disso, os placeholders __DOMINIO__ e __USUARIO__ somem.
# ==============================================================================
set -euo pipefail

DOMAIN="${1:-}"
USER="${2:-}"

if [ -z "$DOMAIN" ] || [ -z "$USER" ]; then
    cat <<'EOF'
Uso: ./configure.sh <dominio> <usuario-github>

Exemplo:
  ./configure.sh soberano.space viniciusphdu
EOF
    exit 1
fi

cd "$(dirname "$0")"

if ! grep -q '__DOMINIO__' index.html 2>/dev/null; then
    echo "! Este site já foi configurado."
    echo "  Domínio atual (CNAME): $(cat CNAME 2>/dev/null || echo '(nenhum)')"
    echo "  Para trocar, edite CNAME e rode:"
    echo "    sed -i 's|DOMINIO-ANTIGO|$DOMAIN|g' index.html install README.md"
    exit 1
fi

for f in index.html install README.md; do
    [ -f "$f" ] || continue
    sed -i "s|__DOMINIO__|${DOMAIN}|g; s|__USUARIO__|${USER}|g" "$f"
done

printf '%s\n' "$DOMAIN" > CNAME

cat <<EOF

  Domínio:  ${DOMAIN}
  Usuário:  ${USER}
  CNAME:    criado

  Próximos passos:

  1. Crie o repositório no GitHub (pode ser público e vazio):
       https://github.com/new  →  ${USER}/soberano-site

  2. Envie:
       git init -b main
       git add -A
       git commit -m "site: versão inicial"
       git remote add origin https://github.com/${USER}/soberano-site.git
       git push -u origin main

  3. Settings → Pages → Source: "Deploy from a branch" → main / (root)

  4. Settings → Pages → Custom domain: ${DOMAIN}
     Depois de o DNS propagar, marque "Enforce HTTPS".

  5. DNS no seu provedor:

       A      @      185.199.108.153
       A      @      185.199.109.153
       A      @      185.199.110.153
       A      @      185.199.111.153
       CNAME  www    ${USER}.github.io

  Opcional (IPv6):
       AAAA   @      2606:50c0:8000::153
       AAAA   @      2606:50c0:8001::153
       AAAA   @      2606:50c0:8002::153
       AAAA   @      2606:50c0:8003::153

EOF
