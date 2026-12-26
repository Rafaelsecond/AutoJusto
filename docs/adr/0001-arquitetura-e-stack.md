# ADR 0001 — Arquitetura Monólito Modular e Stack (FastAPI + React/Vite)

- **Status:** Aceito
- **Data:** 2026-12-26
- **Decisores:** Arquiteto de Software & Fundação (Equipe Um)

## Contexto

Precisamos construir o MVP do **Avaliador Inteligente de Veículos Usados**: uma aplicação web *mobile-first* que integra dados ao vivo da Tabela FIPE, executa um motor explicável de precificação, oferece um Dossiê Inteligente assíncrono via Gemini API e persiste cache e telemetria anônima.

O ambiente local conta com Python 3.14, Node 24 e Docker. O sistema precisa ser simples de desenvolver, testar e manter por humanos e agentes, mas estruturado para evoluir na v2 para PostgreSQL, autenticação opcional e modelos de Machine Learning.

## Decisão

Adotar uma arquitetura de **Monólito Modular** no backend + **SPA estática** no frontend:

- **Backend:** Python 3.14, FastAPI, Pydantic v2, SQLAlchemy 2 (SQLite no MVP, preparado para PostgreSQL em produção), `httpx` assíncrono e SDK `google-genai`.
- **Frontend:** React 19, TypeScript 5, Vite e Tailwind CSS.
- **Separação interna:** camadas explícitas (`api`, `schemas`, `domain`, `services`, `integrations`, `db`), mantendo as regras de negócio puras em `domain/`.

## Alternativas Descartadas

1. **Next.js (Full-stack / SSR):** descartado porque o backend já é uma API dedicada em Python/FastAPI (escolhida pelo ecossistema de dados/ML futuro e integração limpa com IA). Adicionar Next.js introduziria um segundo servidor (Node.js) em produção, complexidade de hidratação SSR/RSC e duplicação de camada BFF sem benefício proporcional para uma ferramenta interativa estilo avaliador.
2. **Microsserviços (ex.: serviço FIPE, serviço Precificação, serviço IA):** descartado por *overengineering*. O volume e a equipe do MVP não justificam o custo de rede, deploy coordenado e observabilidade distribuída.
3. **Django + Django REST Framework:** descartado por ser mais opinativo/pesado para uma API enxuta focada em chamadas assíncronas (`httpx`, Gemini) e validação com Pydantic v2.
4. **PostgreSQL obrigatório desde o primeiro segundo no local:** descartado para o MVP local por exigir container sempre ativo para rodar testes ou iniciar o projeto. Usar SQLAlchemy 2 com SQLite no MVP reduz fricção local e preserva portabilidade direta para PostgreSQL em produção.

## Consequências

### Positivas
- Setup local ultrarrápido (backend sobe com SQLite sem infraestrutura externa; frontend sobe em segundos com Vite).
- Build do frontend gera arquivos estáticos simples, baratos e rápidos de hospedar em qualquer CDN.
- Python no backend prepara o terreno natural para plugar modelos de ML (`scikit-learn` / `lightgbm`) na v2 sem reescrever serviços.
- Fronteira clara entre `domain/` e `integrations/` facilita testes unitários rápidos e confiáveis.

### Trade-offs e Mitigações
- **SEO limitado no SPA puro:** não é prioridade no MVP (ferramenta de avaliação interativa). Se páginas públicas por modelo virarem canal de aquisição na v2, pode-se adicionar *prerendering* ou landing pages estáticas separadas.
- **Escrita concorrente em SQLite:** suficiente para o MVP e carga moderada; em produção com múltiplas instâncias, basta apontar `DATABASE_URL` para PostgreSQL (já suportado pelo SQLAlchemy 2) e ativar migrações via Alembic.
