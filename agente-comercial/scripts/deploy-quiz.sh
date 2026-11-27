#!/usr/bin/env bash
# Publica o quiz das páginas de anúncio (/quiz e /quiz/<segmento>) na VPS.
# Uso: scripts/deploy-quiz.sh <pasta com server/index.js e web/main.jsx de produção já com o quiz> <id da conexão do WhatsApp do quiz>
# index.js e main.jsx de produção estão atrás do git (permissões do Dashboard Meta): por isso vêm montados à parte.
# Guarda cópia dos arquivos antigos e do .env em releases/quiz-<data>/.
set -euo pipefail
cd "$(dirname "$0")/.."
PROD_DIR="$1"; CONN="$2"
[[ "$CONN" =~ ^[a-zA-Z0-9-]{1,80}$ ]] || { echo "conexão inválida"; exit 1; }
K="-i $HOME/.ssh/command_comercial_vps_ed25519"
TS=$(date +%Y%m%d-%H%M%S)
F="server/quiz.js server/quiz-segments.js server/quiz-client.js server/commercial-growth.js server/agent.js server/config.js server/daily-brief.js shared/alert-types.js web/daily-brief.jsx tests/quiz.test.mjs"
P="server/index.js web/main.jsx"
ssh $K root@187.53.104.145 "cd /opt/command-comercial && mkdir -p releases/quiz-$TS && tar czf releases/quiz-$TS/before.tgz .env $P \$(for f in $F; do [ -e \$f ] && echo \$f; done) && echo cópia: releases/quiz-$TS"
STAGE=$(mktemp -d); tar cf - $F | tar xf - -C "$STAGE"; for f in $P; do cp "$PROD_DIR/$f" "$STAGE/$f"; done
tar cf - -C "$STAGE" $F $P | ssh $K root@187.53.104.145 "cd /opt/command-comercial && tar xf - && chown root:root $F $P && (grep -q '^COMMAND_QUIZ_CONNECTION=' .env && sed -i 's/^COMMAND_QUIZ_CONNECTION=.*/COMMAND_QUIZ_CONNECTION=$CONN/' .env || echo 'COMMAND_QUIZ_CONNECTION=$CONN' >> .env) && docker compose -f docker-compose.prod.yml build comercial >/tmp/build-quiz.log 2>&1 && docker compose -f docker-compose.prod.yml up -d --no-deps comercial"
rm -rf "$STAGE"
echo "Publicado. Aguarde o contêiner ficar saudável."
