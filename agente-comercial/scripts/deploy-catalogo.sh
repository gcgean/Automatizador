#!/usr/bin/env bash
# Publica a aba Preços (catálogo de preços dos vendedores) na VPS.
# Uso: scripts/deploy-catalogo.sh <pasta com server/index.js e web/main.jsx de produção já com o catálogo>
# index.js e main.jsx de produção estão atrás do git (permissões do Dashboard Meta): por isso vêm montados à parte.
# Guarda cópia dos arquivos antigos em releases/catalogo-<data>/.
set -euo pipefail
cd "$(dirname "$0")/.."
PROD_DIR="$1"
K="-i $HOME/.ssh/command_comercial_vps_ed25519"
TS=$(date +%Y%m%d-%H%M%S)
F="server/price-catalog.js server/price-print.js server/price-print-client.js server/command-prices.js server/official-commercial-pages.js server/quiz.js server/quiz-client.js web/price-catalog.jsx web/price-catalog.css tests/price-catalog.test.mjs"
P="server/index.js web/main.jsx"
ssh $K root@187.53.104.145 "cd /opt/command-comercial && mkdir -p releases/catalogo-$TS && tar czf releases/catalogo-$TS/before.tgz $P \$(for f in $F; do [ -e \$f ] && echo \$f; done) && echo cópia: releases/catalogo-$TS"
STAGE=$(mktemp -d); tar cf - $F | tar xf - -C "$STAGE"; for f in $P; do cp "$PROD_DIR/$f" "$STAGE/$f"; done
tar cf - -C "$STAGE" $F $P | ssh $K root@187.53.104.145 "cd /opt/command-comercial && tar xf - && chown root:root $F $P && docker compose -f docker-compose.prod.yml build comercial >/tmp/build-catalogo.log 2>&1 && docker compose -f docker-compose.prod.yml up -d --no-deps comercial"
rm -rf "$STAGE"
echo "Publicado. Aguarde o contêiner ficar saudável."
