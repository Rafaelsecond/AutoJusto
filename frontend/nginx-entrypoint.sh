#!/bin/sh
set -eu

# ==============================================================================
# Entrypoint Runtime do Frontend (Google Cloud Run / Nginx Unprivileged)
# ==============================================================================
# Injeta a variável de ambiente API_BASE_URL em /tmp/config.js antes de iniciar
# o Nginx, permitindo usar a mesma imagem Docker em qualquer ambiente sem
# rebuild. Executa como usuário não-root (UID 101).
# ==============================================================================

RAW_URL="${API_BASE_URL:-}"
SAFE_URL=""

if [ -n "$RAW_URL" ]; then
    # Remove espaços/quebras de linha nas extremidades e barras finais redundantes
    TRIMMED_URL="$(printf '%s' "$RAW_URL" | tr -d '\r\n' | sed 's/^[[:space:]]*//; s/[[:space:]]*$//; s:/*$::')"

    # Aceita estritamente URLs http:// ou https:// com caracteres seguros (defesa contra XSS/injeção)
    if printf '%s\n' "$TRIMMED_URL" | grep -Eq '^https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~/-]*)?$'; then
        # Escapa barras invertidas e aspas duplas por defesa em profundidade
        SAFE_URL="$(printf '%s' "$TRIMMED_URL" | sed 's/\\/\\\\/g; s/"/\\"/g')"
    else
        printf 'Aviso: API_BASE_URL ignorada por formato inválido.\n' >&2
    fi
fi

printf 'window.__AUTOJUSTO_CONFIG__ = { API_BASE_URL: "%s" };\n' "$SAFE_URL" > /tmp/config.js

exec nginx -g "daemon off;"
