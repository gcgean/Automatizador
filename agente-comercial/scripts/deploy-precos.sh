#!/usr/bin/env bash
# Publica a leitura de preços oficiais e as páginas de segmento (commit b2aeff9) na VPS.
# Guarda cópia dos arquivos antigos em releases/precos-<data>/before.tgz.
set -euo pipefail
cd "$(dirname "$0")/.."
K="-i $HOME/.ssh/command_comercial_vps_ed25519"
TS=$(date +%Y%m%d-%H%M%S)
F="server/command-prices.js server/commercial-growth.js server/official-commercial-pages.js server/commercial-products.js server/agent.js server/config.js tests/command-prices.test.mjs tests/commercial-pages.test.mjs"
ssh $K root@187.53.104.145 "cd /opt/command-comercial && mkdir -p releases/precos-$TS && tar czf releases/precos-$TS/before.tgz \$(for f in $F; do [ -e \$f ] && echo \$f; done) && echo cópia: releases/precos-$TS"
tar cf - $F | ssh $K root@187.53.104.145 "cd /opt/command-comercial && tar xf - && chown root:root $F && docker compose -f docker-compose.prod.yml build comercial >/tmp/build-precos.log 2>&1 && docker compose -f docker-compose.prod.yml up -d --no-deps comercial && docker exec command_comercial_prod rm -rf /tmp/px"
echo "Publicado. Aguarde o contêiner ficar saudável."
