# Changelog

Todas as mudanças notáveis deste projeto são documentadas neste arquivo.

O formato segue as recomendações de [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/)
e o versionamento adota [Versionamento Semântico (SemVer)](https://semver.org/lang/pt-BR/).

## [0.1.0] - 2026-12-26

Primeira entrega do MVP funcional do **AutoJusto** (*Avaliador Inteligente de Veículos Usados*).

### Adicionado

- **Arquitetura em 2 Velocidades e Documentação Técnica:**
  - Especificação completa (`docs/arquitetura.md`), Design System de referência (`docs/design-system.md`), Guia de Uso e Manutenção (`docs/guia-uso-e-manutencao.md`) e registros de decisão arquitetural (`docs/adr/0001` a `0003`).
- **Backend FastAPI (`backend/`):**
  - Integração com a Tabela FIPE via Parallelum API v2 (primária) e fallback automático na BrasilAPI, com cache persistente em SQLite (7 dias para catálogo, 24h para cotações) e estratégia *stale-while-error*.
  - **Motor Híbrido Explicável (`heuristic-v1`)** para cálculo de Faixa Justa (*Mínimo / Ideal / Teto*), Termômetro de Oportunidade, decomposição (*waterfall*) em `R$` e `%`, alertas de risco (incluindo Laudo Cautelar) e estimativa de custos iniciais (IPVA por UF, transferência e reserva preventiva).
  - **Dossiê Inteligente com IA (opcional e assíncrono):** integração com Google Gemini (`google-genai`), cache de 30 dias por modelo/ano e **degradação graciosa** quando `GEMINI_API_KEY` não está configurada.
  - Telemetria 100% anônima (`anonymous_evaluations`) e contratos versionados em `/api/v1`.
- **Frontend SPA Responsivo (`frontend/`):**
  - Interface *mobile-first* em React 19, TypeScript, Vite e Tailwind CSS com busca de veículo FIPE e modo **"Colar Anúncio" 100% local** (parser com Regex/heurísticas e sinalização de palavras de alerta sem enviar texto externo ao servidor).
  - Tela de resultado com Faixa Justa, Termômetro de Oportunidade, decomposição (*waterfall*), custos iniciais, Dossiê IA assíncrono e atalhos de pesquisa de mercado (Webmotors, OLX, Mercado Livre e iCarros).
  - **Checklist Interativo de Vistoria Presencial** (persistido em `localStorage` e enriquecido com pontos crônicos) e **Comparador Lado a Lado** (2 a 4 veículos).
- **Segurança, Containers e Automação (`scripts/`, `docker-compose.yml`, Dockerfiles):**
  - Hardening de containers não-root em backend (`appuser` + `uvicorn --no-access-log` alinhado à LGPD) e frontend (`USER node` em `dev`, `nginxinc/nginx-unprivileged:1.27-alpine` na porta `8080` em `prod` com `frontend/nginx.conf` contendo `server_tokens off`, fallback SPA e cabeçalhos `CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` e `Permissions-Policy`).
  - Rate limiting por IP com suporte opcional a `TRUSTED_PROXY_IPS` (vazio por padrão contra spoofing de `X-Forwarded-For`), CORS configurável e isolamento estrito de segredos via `.env.example`.
  - Scripts PowerShell idempotentes (`scripts/setup.ps1` e `scripts/check.ps1`) para setup, lint, formatação e execução de testes no Windows.
- **Qualidade e Testes Automatizados:**
  - Suíte com **84 testes automatizados** cobrindo backend (`pytest`: domínio, custos, links, segurança/rate-limit e integração da API) e frontend (`vitest` / Testing Library: parser local, comparador, storage, formatação e componentes principais).
