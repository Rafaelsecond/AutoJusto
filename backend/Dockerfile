# ==============================================================================
# Backend Dockerfile — FastAPI + Python 3.14 (slim, usuário não-root)
# ==============================================================================
# Estrutura base preparada na Fase 1; o pacote "app/" será adicionado na Fase 2.
# Para incluir o SDK opcional do Gemini no build:
#   docker build --build-arg INSTALL_EXTRAS="[ai]" ./backend
# ==============================================================================

ARG PYTHON_VERSION=3.14
FROM python:${PYTHON_VERSION}-slim

ARG INSTALL_EXTRAS=""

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

EXPOSE 8000

# LGPD: --no-access-log evita registrar IPs de clientes em stdout por padrão
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
