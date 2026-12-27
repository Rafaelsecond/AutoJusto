# ==============================================================================
# Backend Dockerfile — FastAPI + Python 3.14 (Cloud Run & Local, não-root)
# ==============================================================================
# Inclui o extra opcional [ai] (google-genai) por padrão para deploy direto no
# Google Cloud Run (o app opera em degradação graciosa sem GEMINI_API_KEY).
# Para omitir o SDK de IA no build:
#   docker build --build-arg INSTALL_EXTRAS="" ./backend
# ==============================================================================

ARG PYTHON_VERSION=3.14
FROM python:${PYTHON_VERSION}-slim

ARG INSTALL_EXTRAS="[ai]"

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Cria usuário não-root para reduzir superfície de ataque em runtime
RUN groupadd --system appgroup && \
    useradd --system --gid appgroup --create-home appuser

# Copia metadados primeiro para aproveitar cache de camadas do Docker
COPY pyproject.toml ./

# Copia código da aplicação (será populado na Fase 2 em backend/app/)
COPY . .

RUN pip install --upgrade pip && \
    pip install ".${INSTALL_EXTRAS}" && \
    mkdir -p /app/data && \
    chown -R appuser:appgroup /app

USER appuser

EXPOSE 8080

# Respeita a variável PORT injetada pelo Google Cloud Run (padrão local: 8000)
# LGPD: --no-access-log evita registrar IPs de clientes em stdout por padrão
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
