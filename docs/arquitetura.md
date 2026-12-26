# Arquitetura de Software — Avaliador Inteligente de Veículos Usados

> **Versão:** 1.0 (MVP)  
> **Responsável:** Arquiteto de Software & Fundação — Equipe Um  
> **Status:** Aprovado para implementação (Fase 1)

---

## 1. Visão Geral e Princípios Arquiteturais

O **Avaliador Inteligente de Veículos Usados** é uma aplicação web responsiva (*mobile-first*) projetada para reduzir a assimetria de informação na compra de carros usados no Brasil. Ele combina dados reais da Tabela FIPE, um motor de precificação transparente e explicável, um dossiê inteligente gerado sob demanda por IA e ferramentas práticas de apoio à decisão (custos iniciais, checklist de vistoria presencial e comparador lado a lado).

A arquitetura foi desenhada sobre quatro princípios:

1. **Simplicidade intencional:** monólito modular no backend + SPA leve no frontend. Sem microsserviços, filas distribuídas ou infraestrutura prematura no MVP.
2. **Arquitetura em 2 Velocidades:**
   - **Velocidade 1 (Síncrona / Instantânea, meta `< 300 ms` em cache):** consulta FIPE (com fallback e cache), cálculo da Faixa Justa no `PricingEngine`, Termômetro de Oportunidade, decomposição (*waterfall*), alertas de risco e custos iniciais.
   - **Velocidade 2 (Assíncrona / Sob demanda):** geração do Dossiê Inteligente via Gemini API em endpoint independente, com cache de 30 dias por modelo/ano e degradação graciosa quando a IA não estiver configurada ou disponível.
3. **Explicabilidade e evolução planejada:** o motor de precificação da v1 é 100% determinístico e auditável, isolado atrás de uma interface (`PricingStrategy`) que permite acoplar modelos de Machine Learning na v2 sem alterar contratos de API ou frontend.
4. **Privacidade e Segurança por Design:** sem login obrigatório no MVP, zero armazenamento de dados pessoais (PII), parser de anúncio executado localmente no navegador (sem scraping server-side) e proteção estrita contra SSRF e *prompt injection*.

---

## 2. Stack Tecnológica Escolhida

### 2.1 Backend — Python 3.14 + FastAPI

| Componente | Tecnologia | Papel |
| :--- | :--- | :--- |
| Linguagem & Runtime | **Python 3.14** | Ecossistema maduro para dados, precificação e futura evolução para ML (v2). |
| Framework Web / API | **FastAPI** | API REST assíncrona, tipada, rápida e com documentação OpenAPI automática. |
| Validação e Contratos | **Pydantic v2** | Validação estrita de entrada/saída, serialização rápida e configurações via `.env`. |
| ORM / Persistência | **SQLAlchemy 2** | Mapeamento moderno e tipado; roda em **SQLite** no MVP e migra para **PostgreSQL** em produção apenas trocando `DATABASE_URL`. |
| Cliente HTTP | **httpx (async)** | Consultas assíncronas com timeout controlado às APIs FIPE (Parallelum v2 e BrasilAPI). |
| Integração IA | **google-genai** | SDK oficial do Google Gemini para geração estruturada (JSON) do Dossiê Inteligente. |
| Proteção / Rate Limit | **slowapi** (ou middleware leve em memória) | Limitação de requisições por IP para proteger cota de APIs externas e da Gemini API. |
| Testes | **pytest + pytest-asyncio + respx** | Testes unitários do motor de preço e testes de integração com mocks HTTP determinísticos. |

### 2.2 Frontend — React + TypeScript + Vite + Tailwind CSS

| Componente | Tecnologia | Papel |
| :--- | :--- | :--- |
| UI & Linguagem | **React 19 + TypeScript 5** | Interface reativa, componentizada e com tipagem alinhada aos contratos da API. |
| Build & Dev Server | **Vite** | Inicialização instantânea, build estático enxuto e zero complexidade de servidor SSR. |
| Estilização | **Tailwind CSS** | Agilidade para layout *mobile-first*, consistente, acessível e responsivo. |
| Ícones | **Lucide React** | Biblioteca leve de ícones vetoriais limpos para sinalização visual e checklist. |
| Testes | **Vitest + Testing Library** | Testes unitários (parser local, utilitários) e testes de componentes críticos. |

### 2.3 Por que React + Vite em vez de Next.js?

Neste projeto, toda a inteligência de negócio, o cache da FIPE e a chamada segura à Gemini API já residem em uma API dedicada em **FastAPI**. Adotar **Next.js** traria um segundo servidor (Node.js) em produção, complexidade de hidratação SSR/RSC e uma camada BFF redundante sem ganho proporcional para o MVP — cujo uso é o de uma ferramenta interativa (calculadora/avaliador).

Com **React + Vite**, o frontend compila para arquivos estáticos puros, simples de hospedar (CDN/Nginx/Vercel/Cloudflare Pages), rápidos de desenvolver e totalmente desacoplados do backend. Caso páginas indexáveis por SEO sejam estratégicas na v2, pode-se adicionar *prerendering* pontual ou landing pages estáticas sem reescrever a aplicação.

### 2.4 Alternativas Descartadas (Resumo)

- **Microsserviços:** complexidade operacional desnecessária para um produto em estágio MVP.
- **Django + DRF:** excelente framework, porém mais pesado e menos idiomático para APIs assíncronas enxutas orientadas a Pydantic.
- **Machine Learning no MVP v1:** ausência de base proprietária de preços reais de fechamento (*cold start*) e menor transparência para o comprador. Detalhado em [`ADR-0002`](./adr/0002-motor-hibrido-explicavel-sem-ml-no-mvp.md).
- **Scraping de URLs de anúncios no backend:** risco severo de SSRF, bloqueios constantes (anti-bot/CAPTCHA) e violação de Termos de Uso de portais terceiros.

---

## 3. Diagrama da Arquitetura (Fluxo em 2 Velocidades)

```mermaid
flowchart TD
    User["Usuário (Mobile / Desktop)"] --> SPA["Frontend SPA (React + Vite + Tailwind)"]

    subgraph Browser["Navegador do Usuário (Local / Privacidade)"]
        SPA --> LocalParser["Parser Local de Anúncio (Regex/Heurísticas)"]
        SPA --> LocalStore["localStorage (Comparador 2-4 carros + Checklist)"]
    end

    SPA -->|"Velocidade 1: POST /api/v1/evaluations (< 300ms cache)"| API["Backend FastAPI (Monólito Modular)"]
    SPA -->|"Catálogo FIPE: GET /api/v1/fipe/*"| API
    SPA -->|"Velocidade 2 (Assíncrono): POST /api/v1/dossier"| API

    subgraph Backend["Backend Python 3.14 + FastAPI"]
        API --> Guard["Middleware: CORS + Rate Limit + Request ID"]
        Guard --> FipeSvc["FipeService (Cache + Fallback)"]
        Guard --> EvalSvc["EvaluationService"]
        Guard --> DossierSvc["DossierService (Cache 30d + Fallback)"]

        EvalSvc --> FipeSvc
        EvalSvc --> Pricing["PricingEngine (Interface PricingStrategy -> HeuristicV1)"]
        EvalSvc --> Costs["CostsCalculator (IPVA por UF + Transferência + Reserva)"]

        FipeSvc --> DB[("SQLite MVP / PostgreSQL Prod")]
        EvalSvc -->|"Telemetria 100% Anônima (Zero PII)"| DB
        DossierSvc --> DB
    end

    FipeSvc -->|"1º Primária (timeout 6s)"| Parallelum["Parallelum FIPE API v2"]
    FipeSvc -->|"2º Fallback (timeout 6s)"| BrasilAPI["BrasilAPI FIPE"]
    DossierSvc -->|"Se GEMINI_API_KEY ativa e cache miss"| Gemini["Google Gemini API (google-genai)"]
    DossierSvc -.->|"Sem chave ou erro -> Degradação Graciosa"| Graceful["Resposta status: unavailable (app segue 100% útil)"]
```

---

## 4. Estrutura de Diretórios e Fronteiras de Responsabilidade

```text
Avaliador_carros_usados/
├── docs/
│   ├── arquitetura.md                  # Este documento
│   └── adr/
│       ├── 0001-arquitetura-e-stack.md
│       ├── 0002-motor-hibrido-explicavel-sem-ml-no-mvp.md
│       └── 0003-camada-ia-assincrona-com-cache-e-degradacao-graciosa.md
│
├── backend/
│   ├── pyproject.toml                  # Dependências e configuração ruff/pytest
│   ├── .env.example                    # Modelo de variáveis de ambiente (sem segredos)
│   ├── app/
│   │   ├── main.py                     # Instância FastAPI, lifespan, CORS, handlers globais
│   │   ├── core/
│   │   │   ├── config.py               # Settings via pydantic-settings (.env)
│   │   │   ├── exceptions.py           # Exceções de domínio e mapeamento HTTP padronizado
│   │   │   ├── logging.py              # Logging estruturado com request_id (sem PII/segredos)
│   │   │   └── rate_limit.py           # Configuração de rate limiting por IP
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── router.py           # Agrega todas as rotas /api/v1
│   │   │       └── endpoints/
│   │   │           ├── health.py       # GET /health
│   │   │           ├── fipe.py         # GET /fipe/*
│   │   │           ├── evaluations.py  # POST /evaluations
│   │   │           └── dossier.py      # POST /dossier
│   │   ├── schemas/                    # Contratos Pydantic v2 (separados dos modelos ORM)
│   │   │   ├── common.py               # Envelope de erro, tipos compartilhados (UF, etc.)
│   │   │   ├── fipe.py                 # Brand, Model, Year, FipePrice, FipeHistory
│   │   │   ├── evaluation.py           # EvaluationRequest, EvaluationResponse, WaterfallItem
│   │   │   └── dossier.py              # DossierRequest, DossierResponse, ChronicIssue
│   │   ├── domain/                     # Núcleo puro de regras (zero dependência de HTTP/DB)
│   │   │   ├── pricing/
│   │   │   │   ├── interfaces.py       # Protocol PricingStrategy (contrato v1 e ML v2)
│   │   │   │   ├── constants.py        # Pesos, coeficientes regionais, limites de ajuste
│   │   │   │   └── heuristic_engine.py # Implementação explicável v1 + termômetro + alertas
│   │   │   ├── costs/
│   │   │   │   ├── ipva_rates.py       # Alíquotas médias estimadas de IPVA por UF
│   │   │   │   └── calculator.py       # Cálculo de IPVA, transferência e reserva preventiva
│   │   │   └── market_links.py         # Gerador seguro de URLs pré-filtradas para portais
│   │   ├── services/                   # Orquestração entre domínio, banco e integrações
│   │   │   ├── fipe_service.py         # Cache 2 níveis + fallback Parallelum -> BrasilAPI
│   │   │   ├── evaluation_service.py   # Orquestra FIPE + PricingEngine + Costs + Telemetria
│   │   │   └── dossier_service.py      # Cache 30d + GeminiClient + degradação graciosa
│   │   ├── integrations/               # Adaptadores isolados para APIs externas
│   │   │   ├── fipe_parallelum.py      # Cliente Parallelum FIPE API v2
│   │   │   ├── fipe_brasilapi.py       # Cliente fallback BrasilAPI FIPE
│   │   │   └── gemini_client.py        # Cliente google-genai com saída JSON estruturada
│   │   └── db/
│   │       ├── base.py                 # DeclarativeBase SQLAlchemy 2
│   │       ├── session.py              # Engine, SessionLocal e init_db
│   │       ├── models.py               # FipeCache, AiDossierCache, AnonymousEvaluation
│   │       └── repositories/
│   │           ├── fipe_cache_repo.py
│   │           ├── dossier_cache_repo.py
│   │           └── evaluation_repo.py
│   └── tests/
│       ├── conftest.py                 # Fixtures de DB SQLite em memória e TestClient
│       ├── unit/                       # Testes puros do PricingEngine, CostsCalculator, etc.
│       └── integration/                # Testes dos endpoints com mocks HTTP (respx)
│
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.ts
    ├── index.html
    ├── .env.example                    # VITE_API_BASE_URL=http://localhost:8000
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── types/                      # Tipos TypeScript espelhando schemas do backend
        │   ├── fipe.ts
        │   ├── evaluation.ts
        │   ├── dossier.ts
        │   └── comparator.ts
        ├── services/
        │   └── api.ts                  # Cliente HTTP tipado para /api/v1 com timeout e erros
        ├── utils/
        │   ├── formatters.ts           # Moeda BRL, quilometragem, percentuais
        │   ├── adParser.ts             # Parser local de texto de anúncio + palavras de alerta
        │   └── storage.ts              # Wrapper seguro para localStorage (comparador/checklist)
        ├── components/
        │   └── ui/                     # Button, Card, Badge, Select, Alert, Skeleton, Tabs
        └── features/
            ├── vehicle-input/          # Modo Busca FIPE + Modo Colar Anúncio + Conservação/Laudo
            ├── evaluation-result/      # Termômetro, Faixa Justa, Waterfall, Alertas de Risco
            ├── ai-dossier/             # Dossiê IA assíncrono (loading, pronto, modo degradado)
            ├── decision-support/       # Custos Iniciais, Checklist de Vistoria, Links de Portais
            └── comparator/             # Comparador lado a lado (2 a 4 carros)
```

### Regras de Fronteira entre Camadas (Backend)
- `api/` só conhece `schemas/` e `services/`. Nunca acessa `db/` ou `integrations/` diretamente.
- `domain/` contém lógica pura em Python (sem importar `fastapi`, `sqlalchemy` ou `httpx`). Isso garante testes unitários instantâneos e facilita trocar ou estender o motor de preço na v2.
- `services/` coordena `domain/`, `db/repositories/` e `integrations/`.
- `integrations/` traduz respostas externas para tipos internos e trata timeouts/erros de rede.

---

## 5. Contratos de API REST (`/api/v1`)

Todas as rotas da API usam o prefixo `/api/v1`, aceitam e retornam `application/json` em UTF-8 e incluem o cabeçalho `X-Request-ID` na resposta.

### 5.1 Padrão de Erro

Qualquer erro (`4xx` ou `5xx`) segue este contrato único:

```json
{
  "error": {
    "code": "FIPE_UNAVAILABLE",
    "message": "Não foi possível consultar a Tabela FIPE no momento. Tente novamente em instantes.",
    "details": [],
    "request_id": "req_9f8a7c6b5d4e"
  }
}
```

| HTTP Status | `error.code` | Quando ocorre |
| :--- | :--- | :--- |
| `400` | `INVALID_REQUEST` | Regra de entrada inválida (ex.: combinações incoerentes). |
| `404` | `VEHICLE_NOT_FOUND` | Marca, modelo ou ano inexistente na Tabela FIPE. |
| `422` | `VALIDATION_ERROR` | Falha na validação Pydantic v2 (`details` lista campos e motivos). |
| `429` | `RATE_LIMIT_EXCEEDED` | Cliente excedeu o limite de requisições por janela de tempo. |
| `502` / `503` | `FIPE_UNAVAILABLE` | APIs primária e fallback indisponíveis e sem cache reaproveitável. |
| `500` | `INTERNAL_ERROR` | Erro inesperado (mensagem genérica, sem vazar stack trace ou segredos). |

---

### 5.2 `GET /api/v1/health`

Verifica saúde da API, conectividade com o banco e se a camada de IA está habilitada (sem jamais expor chaves).

**Resposta `200 OK`:**
```json
{
  "status": "ok",
  "version": "1.0.0",
  "database": "ok",
  "ai_enabled": true
}
```

---

### 5.3 Endpoints de Catálogo FIPE

1. **`GET /api/v1/fipe/brands`**
   - Retorna todas as marcas de carros disponíveis na FIPE.
   - **Resposta `200 OK`:**
     ```json
     {
       "source": "parallelum",
       "cached": true,
       "stale": false,
       "items": [
         { "code": "21", "name": "Fiat" },
         { "code": "59", "name": "VW - VolksWagen" }
       ]
     }
     ```
2. **`GET /api/v1/fipe/brands/{brand_code}/models`**
   - Retorna modelos da marca. Formato idêntico (`items: [{ "code": "...", "name": "..." }]`).
3. **`GET /api/v1/fipe/brands/{brand_code}/models/{model_code}/years`**
   - Retorna anos/combustíveis disponíveis (`items: [{ "code": "2020-5", "name": "2020 Flex" }]`).
4. **`GET /api/v1/fipe/brands/{brand_code}/models/{model_code}/years/{year_code}`**
   - Retorna a cotação FIPE detalhada e a tendência histórica recente (quando disponível).
   - **Resposta `200 OK`:**
     ```json
     {
       "source": "parallelum",
       "cached": true,
       "stale": false,
       "vehicle": {
         "fipe_code": "005509-3",
         "brand": "VW - VolksWagen",
         "model": "Polo 1.0 200 TSI Comfortline Automático",
         "model_year": 2020,
         "fuel": "Flex",
         "reference_month": "maio de 2026"
       },
       "price_brl": 76450.0,
       "history": [
         { "month": "fevereiro de 2026", "price_brl": 77900.0 },
         { "month": "março de 2026", "price_brl": 77300.0 },
         { "month": "abril de 2026", "price_brl": 76800.0 },
         { "month": "maio de 2026", "price_brl": 76450.0 }
       ],
       "trend_percent": -1.86
     }
     ```
   - *Nota sobre fallback BrasilAPI:* caso a Parallelum v2 esteja indisponível, o `FipeService` recorre à BrasilAPI (consulta por código FIPE ou tabela) e, caso ambas falhem, serve o último cache válido com `"stale": true` para não bloquear o usuário.

---

### 5.4 `POST /api/v1/evaluations` (Velocidade 1 — Avaliação Completa)

Executa a consulta FIPE (via cache/serviço), calcula a Faixa Justa explicável pelo `PricingEngine`, compara com o preço pedido (se informado), gera alertas de risco, estima custos iniciais e monta links de mercado.

**Payload de Entrada (`EvaluationRequest`):**
```json
{
  "brand_code": "59",
  "model_code": "8123",
  "year_code": "2020-5",
  "asking_price_brl": 71900.0,
  "mileage_km": 68000,
  "uf": "SP",
  "condition": "bom",
  "history": {
    "single_owner": true,
    "dealership_service": true,
    "has_manual_spare_key": true
  },
  "inspection": {
    "status": "aprovado_com_apontamentos",
    "flags": ["retoque_pintura"]
  }
}
```

**Regras de Validação (Pydantic v2):**
- `asking_price_brl`: opcional (`float | None`), se informado: `1000.0 <= valor <= 10000000.0`.
- `mileage_km`: obrigatório (`int`), `0 <= valor <= 2000000`.
- `uf`: enum restrito às 27 unidades federativas brasileiras (`AC`..`TO`).
- `condition`: enum `excelente | bom | regular | precisa_reparos`.
- `inspection.status`: enum `nao_feito | aprovado | aprovado_com_apontamentos | reprovado`.
- `inspection.flags`: lista sem duplicatas dos valores permitidos: `leilao | sinistro | estrutural | retoque_pintura | motor_cambio_obs | adulteracao_km`.

**Resposta `200 OK` (`EvaluationResponse`):**
```json
{
  "evaluation_id": "550e8400-e29b-41d4-a716-446655440000",
  "vehicle": {
    "fipe_code": "005509-3",
    "brand": "VW - VolksWagen",
    "model": "Polo 1.0 200 TSI Comfortline Automático",
    "model_year": 2020,
    "fuel": "Flex",
    "reference_month": "maio de 2026"
  },
  "fipe": {
    "price_brl": 76450.0,
    "source": "parallelum",
    "cached": true,
    "stale": false,
    "history": [
      { "month": "março de 2026", "price_brl": 77300.0 },
      { "month": "abril de 2026", "price_brl": 76800.0 },
      { "month": "maio de 2026", "price_brl": 76450.0 }
    ],
    "trend_percent": -1.1
  },
  "fair_price": {
    "min_brl": 73800.0,
    "ideal_brl": 77700.0,
    "max_brl": 80800.0,
    "engine_version": "heuristic-v1"
  },
  "opportunity": {
    "asking_price_brl": 71900.0,
    "delta_vs_ideal_brl": -5800.0,
    "delta_vs_ideal_percent": -7.46,
    "verdict": "excelente_oportunidade",
    "label": "Excelente oportunidade",
    "summary": "O preço pedido está 7,5% abaixo do valor justo estimado para este perfil de veículo."
  },
  "waterfall": [
    {
      "code": "FIPE_BASE",
      "label": "Valor Base Tabela FIPE",
      "category": "base",
      "impact_percent": 0.0,
      "impact_brl": 76450.0,
      "explanation": "Referência oficial de mercado para maio de 2026."
    },
    {
      "code": "MILEAGE",
      "label": "Quilometragem (68.000 km)",
      "category": "mileage",
      "impact_percent": 1.0,
      "impact_brl": 764.5,
      "explanation": "Abaixo da média esperada (~81.000 km para 6 anos de uso)."
    },
    {
      "code": "HISTORY",
      "label": "Histórico documentado",
      "category": "history",
      "impact_percent": 5.5,
      "impact_brl": 4204.75,
      "explanation": "Único dono (+2%), revisões em dia (+2,5%) e manual/chave reserva (+1%)."
    },
    {
      "code": "INSPECTION",
      "label": "Laudo cautelar (apontamentos)",
      "category": "inspection",
      "impact_percent": -3.0,
      "impact_brl": -2293.5,
      "explanation": "Retoque de pintura registrado (-3%)."
    },
    {
      "code": "REGIONAL_UF",
      "label": "Liquidez regional (SP)",
      "category": "regional",
      "impact_percent": -1.86,
      "impact_brl": -1425.75,
      "explanation": "Ajuste de oferta e liquidez de mercado na UF informada."
    }
  ],
  "risk_alerts": [
    {
      "severity": "info",
      "code": "REPAINT_CHECK",
      "title": "Retoque de pintura apontado",
      "message": "Peça o detalhe das peças repintadas no laudo para confirmar que não houve reparo estrutural."
    }
  ],
  "initial_costs": {
    "uf": "SP",
    "ipva_rate_percent": 4.0,
    "estimated_ipva_brl": 3058.0,
    "transfer_fee_brl": 390.0,
    "preventive_reserve_brl": 2293.5,
    "total_estimated_brl": 5741.5,
    "disclaimer": "Valores estimados para planejamento. Taxas estaduais e eventuais débitos devem ser conferidos no DETRAN da UF."
  },
  "market_links": [
    { "portal": "Webmotors", "url": "https://www.webmotors.com.br/carros/estoque/volkswagen/polo?anomodelo=2020" },
    { "portal": "OLX", "url": "https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios?q=VW+Polo+2020" },
    { "portal": "Mercado Livre", "url": "https://lista.mercadolivre.com.br/veiculos/carros-caminhonetes/vw-polo-2020" },
    { "portal": "iCarros", "url": "https://www.icarros.com.br/ache/listaanuncios.jsp?bid=0&sop=esc_4.1_-&q=Polo+2020" }
  ]
}
```

#### Regras de Referência do `PricingEngine` (`heuristic-v1`)

| Fator | Regra base (transparente no *waterfall*) |
| :--- | :--- |
| **Base** | Preço FIPE vigente. |
| **Quilometragem** | Referência: `13.500 km/ano` (idade mínima considerada = 1 ano). Faixa neutra: `10.000` a `16.000 km/ano`. Km baixa bonifica até `+5%`; km alta penaliza progressivamente até `-18%`. Km anormalmente baixa sem revisões gera alerta de verificação de hodômetro. |
| **Conservação** | `excelente: +4%`, `bom: 0%`, `regular: -7%`, `precisa_reparos: -15%`. |
| **Histórico** | Único dono (`+2%`), revisões em concessionária/em dia (`+2,5%`), manual + chave reserva (`+1%`). |
| **Laudo Cautelar** | `aprovado: +1,5%`; `nao_feito: 0%` (com alerta de recomendação); `aprovado_com_apontamentos`: soma das flags (`retoque_pintura: -3%`, `motor_cambio_obs: -8%`, `estrutural: -18%`, `leilao: -20%`, `sinistro: -25%`, `adulteracao_km: -30%`); `reprovado`: penalidade mínima de `-25%` + alerta crítico. |
| **Regional (UF)** | Ajuste sutil de oferta/liquidez entre `-2%` e `+2%`. |
| **Limites globais** | Ajuste total limitado ao intervalo `[-55%, +15%]` sobre a FIPE (evita valores absurdos). |
| **Faixa Justa** | `ideal` = FIPE ajustada (arredondada para múltiplo de R$ 100); `min = ideal * 0,95`; `max = ideal * 1,04`. |
| **Termômetro** | `< 78% do ideal`: `suspeito_muito_abaixo`; `78% a min`: `excelente_oportunidade`; `min a max`: `preco_justo`; `max a 112% do ideal`: `acima_do_mercado`; `> 112% do ideal`: `caro`. |

---

### 5.5 `POST /api/v1/dossier` (Velocidade 2 — Dossiê Inteligente IA)

Endpoint independente e assíncrono no frontend. Recebe **exclusivamente dados estruturados do veículo** (jamais texto livre de anúncio) para gerar ou recuperar do cache (30 dias) o dossiê qualitativo do modelo/ano.

**Payload de Entrada (`DossierRequest`):**
```json
{
  "fipe_code": "005509-3",
  "brand": "VW - VolksWagen",
  "model": "Polo 1.0 200 TSI Comfortline Automático",
  "model_year": 2020,
  "fuel": "Flex"
}
```

**Resposta `200 OK` (quando disponível):**
```json
{
  "status": "ready",
  "cached": false,
  "cached_until": "2026-06-25T17:30:00Z",
  "model_used": "gemini-2.5-flash",
  "disclaimer": "Conteúdo gerado por Inteligência Artificial como apoio informativo. Confirme itens mecânicos e documentais com mecânico de confiança e laudo cautelar.",
  "dossier": {
    "executive_summary": "Hatch compacto de boa liquidez, motor 1.0 turbo eficiente e ótimo pacote de segurança para a categoria...",
    "market_history": "Lançado na linha 2018 sobre a plataforma MQB, manteve alta procura no mercado de seminovos...",
    "pros": [
      "Desempenho e consumo equilibrados do motor 200 TSI",
      "Boa nota de segurança estrutural e controles de estabilidade de série",
      "Alta liquidez de revenda"
    ],
    "cons": [
      "Acabamento interno majoritariamente em plástico rígido",
      "Manutenção de injeção direta exige combustível de procedência"
    ],
    "chronic_issues": [
      {
        "component": "Bicos injetores e bomba de alta pressão",
        "severity": "alta",
        "what_to_check": "Avaliar marcha lenta a frio, histórico de troca de velas e ausência de luz de injeção acesa."
      },
      {
        "component": "Acabamento de painel e portas",
        "severity": "baixa",
        "what_to_check": "Testar em piso irregular para identificar ruídos internos excessivos."
      }
    ],
    "negotiation_tips": [
      "Solicite notas fiscais das trocas de óleo do câmbio automático e velas (a cada 40-60 mil km).",
      "Se os pneus estiverem próximos do TWI, use o custo de substituição (~R$ 2.000) como argumento de desconto."
    ]
  }
}
```

**Resposta `200 OK` em Modo Degradado (`GEMINI_API_KEY` ausente, timeout ou cota esgotada):**
```json
{
  "status": "unavailable",
  "cached": false,
  "cached_until": null,
  "model_used": null,
  "disclaimer": "O Dossiê Inteligente por IA está temporariamente indisponível. A avaliação numérica FIPE, custos e checklist seguem 100% disponíveis.",
  "dossier": null
}
```

---

## 6. Modelagem do Banco de Dados

O backend usa **SQLAlchemy 2** com **SQLite** no MVP (arquivo local `data/avaliador.db`) e compatibilidade direta com **PostgreSQL** em produção. Não há nenhuma tabela com dados pessoais (PII) no MVP.

```mermaid
erDiagram
    FIPE_CACHE {
        int id PK
        string cache_key UK
        string source
        string reference_month
        text payload_json
        datetime fetched_at
        datetime expires_at
    }

    AI_DOSSIER_CACHE {
        int id PK
        string fipe_code
        int model_year
        string fuel
        string prompt_version
        string model_used
        text payload_json
        datetime created_at
        datetime expires_at
    }

    ANONYMOUS_EVALUATIONS {
        string id PK
        datetime created_at
        string fipe_code
        string brand_name
        string model_name
        int model_year
        string fuel
        string uf
        float fipe_price_brl
        float asking_price_brl
        int mileage_km
        string condition
        string inspection_status
        text inspection_flags_json
        float fair_min_brl
        float fair_ideal_brl
        float fair_max_brl
        string verdict
        string engine_version
    }
```

### Políticas de Cache e Retenção

| Tabela | Chave Lógica | TTL | Estratégia |
| :--- | :--- | :--- | :--- |
| `fipe_cache` | `cache_key` (ex.: `brands`, `models:59`, `price:59:8123:2020-5`) | Catálogo: **7 dias** / Preço: **24 horas** | *Read-through cache* com *stale-while-error*: se as APIs externas falharem, serve o dado expirado com `stale: true`. |
| `ai_dossier_cache` | Unique(`fipe_code`, `model_year`, `fuel`, `prompt_version`) | **30 dias** | Reduz custo de tokens em >90% para modelos populares e acelera respostas repetidas. Trocar `prompt_version` invalida resultados antigos sem migração manual. |
| `anonymous_evaluations` | `id` (UUID v4) | Retenção analítica | Telemetria 100% anônima (sem IP, nome, e-mail, placa ou texto do anúncio) para calibrar pesos e construir base futura de ML (v2). |

### Caminho de Evolução para v2 (Auth + Upload de Laudo Cautelar PDF)
- **PostgreSQL:** alternar `DATABASE_URL` no `.env` e adotar `alembic` para migrações versionadas.
- **Autenticação opcional:** adicionar tabela `users` e `saved_evaluations` sem quebrar o uso anônimo gratuito.
- **Upload de PDF de Laudo Cautelar:** endpoint dedicado com limite de tamanho/tipo MIME, extração de apontamentos em memória com anonimização prévia (remoção de CPF, nome, placa e RENAVAM) e descarte imediato do arquivo original após extração.

---

## 7. Mapa de Telas e Componentes Principais (Mobile-First)

A experiência foi desenhada para entregar valor em menos de 30 segundos no celular, sem cadastro e sem poluição visual.

```mermaid
flowchart LR
    T1["1. Entrada sem Fricção (Busca FIPE ou Colar Anúncio)"] --> T2["2. Perfil do Carro (KM, UF, Conservação, Laudo)"]
    T2 --> T3["3. Resultado Imediato (Termômetro + Faixa Justa + Waterfall)"]
    T3 --> T4["4. Dossiê IA (Carregamento Assíncrono Independente)"]
    T3 --> T5["5. Apoio à Decisão (Custos + Checklist + Links Reais)"]
    T3 --> T6["6. Comparador Lado a Lado (2-4 carros no localStorage)"]
```

### Componentes-Chave da Interface

1. **Header Enxuto:** marca do produto, botão flutuante/contador do **Comparador (`0/4`)** e link discreto para "Como calculamos".
2. **Card de Entrada (`VehicleInputCard`):**
   - **Aba "Buscar na FIPE":** selects pesquisáveis em cascata (`Marca` → `Modelo` → `Ano`).
   - **Aba "Colar Anúncio":** campo de texto + botão "Extrair dados". O parser local (`src/utils/adParser.ts`) identifica preço, ano, km, indícios de marca/modelo e **palavras de alerta** (`leilão`, `sinistro`, `repasse`, `abaixo da FIPE`, `monta`, `recuperado`, `sem garantia`), pré-preenchendo os campos editáveis e alertando o usuário antes mesmo da consulta.
   - **Bloco de Estado & Laudo:** KM, UF, preço pedido (opcional), conservação (4 botões tácteis), toggles de histórico e seletor de Laudo Cautelar + flags.
3. **Painel de Resultado — Velocidade 1 (`EvaluationResultPanel`):**
   - **Termômetro de Oportunidade (`OpportunityThermometer`):** barra visual colorida e acessível (com texto + ícone, não só cor) posicionando o preço pedido frente à Faixa Justa (`Suspeito` | `Excelente` | `Justo` | `Acima` | `Caro`).
   - **Cartão de Faixa Justa (`FairPriceRangeCard`):** destaque para Mínimo / Ideal / Teto + Valor FIPE e tendência dos últimos meses.
   - **Alertas de Risco (`RiskAlertsBanner`):** cartões de atenção para sinais críticos (preço muito abaixo, leilão, sinistro, ausência de laudo).
   - **Decomposição Explicável (`PriceWaterfall`):** linha a linha mostrando quanto cada fator somou ou reduziu em R$ e %.
4. **Dossiê Inteligente IA — Velocidade 2 (`AiDossierSection`):**
   - Renderiza *skeleton* suave enquanto chama `POST /api/v1/dossier` em paralelo.
   - Abas limpas: **Resumo & Mercado**, **Prós & Contras**, **Pontos Crônicos** (com nível de severidade) e **Dicas de Negociação**.
   - Em modo degradado (`unavailable`), exibe um aviso cordial sem gerar sensação de erro.
5. **Apoio à Decisão (`DecisionSupportTabs`):**
   - **Custos Iniciais:** estimativa detalhada de IPVA (alíquota da UF), transferência e reserva preventiva (3% do valor).
   - **Checklist Interativo de Vistoria Presencial:** dividido em Documentação, Lataria/Estrutura, Mecânica/Motor, Interior/Elétrica e Test-Drive — com barra de progresso, salvo localmente no navegador, e injeção automática dos "Pontos Crônicos" retornados pela IA.
   - **Conferir Anúncios Reais:** links externos sanitizados com `rel="noopener noreferrer"` para Webmotors, OLX, Mercado Livre e iCarros.
6. **Comparador Lado a Lado (`ComparatorDrawer` / View):**
   - Armazena até 4 avaliações no `localStorage`.
   - Tabela responsiva (cards empilháveis no mobile, colunas no desktop) destacando automaticamente a melhor oportunidade e o menor custo total estimado.

---

## 8. Segurança, Privacidade (LGPD) e Performance

| Dimensão | Diretriz Obrigatória |
| :--- | :--- |
| **Anti-SSRF e Termos de Uso** | O backend **nunca** recebe nem faz requisição para URLs fornecidas pelo usuário. A funcionalidade "Colar Anúncio" roda 100% localmente no navegador sobre texto colado. |
| **Anti-Prompt Injection** | O endpoint `POST /api/v1/dossier` aceita apenas identificadores/metadados curtos e validados da FIPE (`fipe_code`, `brand`, `model`, `model_year`, `fuel`), com limites rígidos de tamanho e caracteres — nunca texto livre de anúncio. |
| **Gestão de Segredos** | `GEMINI_API_KEY` e configurações sensíveis existem apenas no `.env` do backend (nunca no frontend, nunca no Git, nunca em logs ou payloads de erro). |
| **Rate Limiting** | Limite por IP: `60 req/min` nas rotas gerais e `10 req/min` em `POST /api/v1/dossier` para proteção de custo e cota. |
| **CORS & Headers** | `ALLOWED_ORIGINS` explícito via `.env` (sem `*` em produção). Headers básicos de segurança (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`). |
| **LGPD (Privacidade)** | Nenhum dado pessoal (nome, CPF, e-mail, telefone, placa, IP) é coletado ou persistido. Comparador e checklist residem exclusivamente no `localStorage` do dispositivo do usuário. |
| **Performance e Resiliência** | Timeouts curtos no `httpx` (`6s` Parallelum, `6s` BrasilAPI), fallback automático entre APIs FIPE, *stale-while-error* no cache SQLite e cache de 30 dias no Dossiê IA. |

---

## 9. Termos Técnicos Usados (Guia Didático)

- **Monólito Modular:** um único aplicativo backend (simples de rodar e implantar), mas internamente bem dividido em módulos com responsabilidades claras (`api`, `domain`, `services`, `db`, `integrations`).
- **SPA (*Single Page Application*):** aplicação web em que o navegador carrega a interface uma vez e atualiza a tela dinamicamente consultando a API, proporcionando navegação rápida sem recarregar a página inteira.
- **Arquitetura em 2 Velocidades:** separar o que precisa responder instantaneamente (cálculo numérico + FIPE em cache) do que pode levar alguns segundos (geração de texto com IA), evitando deixar o usuário esperando por tudo de uma vez.
- **Cache com TTL e *Stale-While-Error*:** guardar respostas recentes no banco por um tempo de validade (*Time To Live*). Se a API externa cair, o sistema consegue entregar o dado guardado mais recente com um aviso (*stale*), mantendo o app no ar.
- **Degradação Graciosa:** capacidade do sistema continuar funcionando bem mesmo quando um recurso secundário (como a IA) está sem chave ou temporariamente indisponível.
- **Interface / Protocol (`PricingStrategy`):** contrato de código que define *o que* o motor de preço recebe e devolve, permitindo trocar a implementação interna (de regras heurísticas na v1 para Machine Learning na v2) sem quebrar o resto do sistema.
- **SSRF (*Server-Side Request Forgery*):** vulnerabilidade em que um invasor induz o servidor a acessar endereços internos ou indevidos — eliminada aqui por não fazer *scraping* de URLs no backend.
- **Prompt Injection:** tentativa de inserir instruções maliciosas em um texto livre enviado a uma IA para alterar seu comportamento — mitigada ao enviar apenas dados estruturados da FIPE ao Gemini.
- **Rate Limiting:** limite de quantas requisições um mesmo endereço pode fazer por minuto, protegendo o servidor contra abusos e custos inesperados de API.
- **PII (*Personally Identifiable Information*) / LGPD:** qualquer dado que permita identificar uma pessoa (nome, telefone, placa, IP). Não armazenar PII no MVP simplifica a conformidade com a Lei Geral de Proteção de Dados.
