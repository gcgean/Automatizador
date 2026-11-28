#!/usr/bin/env bash
# Publica na VPS: ícone de cadência e data de abertura nos cards, e as 4 páginas novas de 28/11/2026
# (loja-de-roupas, mercadinho, autopecas, industria) na HELENA, no quiz e na tabela de preços.
# Uso: scripts/deploy-paginas-2811.sh <pasta com web/main.jsx de produção já com o card novo>
# main.jsx de produção está atrás do git (permissões do Dashboard Meta): por isso vem montado à parte.
# Guarda cópia dos arquivos antigos em releases/paginas-<data>/.
set -euo pipefail
cd "$(dirname "$0")/.."
PROD_DIR="$1"
K="-i $HOME/.ssh/command_comercial_vps_ed25519"
TS=$(date +%Y%m%d-%H%M%S)
F="server/tickets.js server/official-commercial-pages.js server/commercial-products.js server/quiz-segments.js server/price-catalog.js web/cards.css tests/tickets.test.mjs tests/quiz.test.mjs tests/price-catalog.test.mjs tests/command-prices.test.mjs"
P="web/main.jsx"
ssh $K root@187.53.104.145 "cd /opt/command-comercial && mkdir -p releases/paginas-$TS && tar czf releases/paginas-$TS/before.tgz $P \$(for f in $F; do [ -e \$f ] && echo \$f; done) && echo cópia: releases/paginas-$TS"
STAGE=$(mktemp -d); tar cf - $F | tar xf - -C "$STAGE"; for f in $P; do mkdir -p "$STAGE/$(dirname $f)"; cp "$PROD_DIR/$f" "$STAGE/$f"; done
tar cf - -C "$STAGE" $F $P | ssh $K root@187.53.104.145 "cd /opt/command-comercial && tar xf - && chown root:root $F $P && docker compose -f docker-compose.prod.yml build comercial >/tmp/build-paginas.log 2>&1 && docker compose -f docker-compose.prod.yml up -d --no-deps comercial"
rm -rf "$STAGE"
echo "Publicado. Aguarde o contêiner ficar saudável."
