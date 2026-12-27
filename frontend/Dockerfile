# ==============================================================================
# Frontend Dockerfile — Multi-stage (React + TypeScript + Vite + Tailwind CSS)
# ==============================================================================
# Estágios:
#   - dev:  servidor Vite para desenvolvimento local via docker compose
#   - prod: build estático enxuto servido por Nginx (produção)
# ==============================================================================

# --- Estágio base: instala dependências Node ---
FROM node:24-alpine AS base

WORKDIR /app

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# --- Estágio de desenvolvimento (não-root) ---
FROM base AS dev

COPY --chown=node:node . .
RUN chown -R node:node /app

USER node

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]

# --- Estágio de build de produção ---
FROM base AS build

ARG VITE_API_BASE_URL=http://localhost:8000
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

COPY . .
RUN npm run build

# --- Estágio final de produção (Nginx unprivileged, não-root na porta 8080) ---
FROM nginxinc/nginx-unprivileged:1.27-alpine AS prod

USER root
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx-entrypoint.sh /usr/local/bin/nginx-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/nginx-entrypoint.sh && \
    chmod 0755 /usr/local/bin/nginx-entrypoint.sh
COPY --from=build /app/dist /usr/share/nginx/html

# Retorna explicitamente ao usuário não-root da imagem unprivileged (nginx / UID 101)
USER 101

EXPOSE 8080

CMD ["/usr/local/bin/nginx-entrypoint.sh"]
