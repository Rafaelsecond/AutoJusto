# AutoJusto

[![CI](https://github.com/Rafaelsecond/AutoJusto/actions/workflows/ci.yml/badge.svg)](https://github.com/Rafaelsecond/AutoJusto/actions/workflows/ci.yml)
[![Demo ao Vivo](https://img.shields.io/badge/Demo%20ao%20Vivo-autojusto--web.onrender.com-0D536B?style=flat)](https://autojusto-web.onrender.com)
[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=flat&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=flat&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19-20232A?style=flat&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**Descubra se o preço do veículo é justo em 30 segundos.**

O **AutoJusto** é uma aplicação web *mobile-first* (instalável como **PWA**) construída para reduzir a **assimetria de informação** na compra de **carros e motos usados** no Brasil. Em poucos toques, o comprador cruza o valor oficial da Tabela FIPE com quilometragem, conservação, histórico e laudo cautelar, entende **cada real** de ajuste no preço e sai pronto para negociar com segurança.

> **Demo ao vivo:** **[https://autojusto-web.onrender.com](https://autojusto-web.onrender.com)** *(instalável no celular como app/PWA).*
> *Nota: a API roda no plano gratuito do Render; se o servidor estiver adormecido por inatividade, a primeira consulta pode levar cerca de 40–50 segundos para acordar (*cold start*), ficando instantânea logo em seguida.*

---

## Visão Geral da Interface

<table>
  <tr>
    <td align="center" width="32%">
      <img src="docs/screenshots/menu-mobile.png" alt="Tela-menu inicial Liquid Glass no celular" width="230" /><br />
      <sub><b>Menu inicial Liquid Glass (Mobile)</b><br/>Com gesto de arrastar para cima</sub>
    </td>
    <td align="center" width="68%">
      <img src="docs/screenshots/entrada-desktop.png" alt="Tela de entrada com seleção Carros/Motos e busca FIPE" width="520" /><br />
      <sub><b>Entrada rápida — Carros &amp; Motos (Desktop)</b><br/>Busca FIPE oficial ou colar anúncio 100% local</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="32%">
      <img src="docs/screenshots/dossie-mobile.png" alt="Dossiê IA v4 com ficha rápida, consumo e estimativa de seguro" width="230" /><br />
      <sub><b>Ficha, Consumo &amp; Seguro IA (Mobile)</b><br/>Estimativas transparentes com ícones explicativos</sub>
    </td>
    <td align="center" width="68%">
      <img src="docs/screenshots/laudo-desktop.png" alt="Laudo Inteligente com Termômetro de Oportunidade, Faixa Justa e Conta Aberta" width="520" /><br />
      <sub><b>Laudo Inteligente &amp; Conta Aberta (Desktop)</b><br/>Termômetro, Faixa Justa e decomposição passo a passo</sub>
    </td>
  </tr>
</table>

---

## Principais Recursos

- **Experiência *Mobile-First* & PWA Instalável:** tela-menu inicial *Liquid Glass* com gesto de arrastar para cima, barra de navegação fixa translúcida, suporte a instalação direta na tela inicial do celular (`manifest.webmanifest` + Service Worker) e **Guia Prático** interativo com passo a passo para 5 situações reais de compra.
- **Suporte completo a Carros e Motos:** seletor rápido `Carros` / `Motos` com consultas FIPE dedicadas (incluindo tradução amigável do código `32000` da FIPE para `0 km (Novo)`), referência de quilometragem ajustada (`13.500 km/ano` carros, `9.000 km/ano` motos), alíquotas estaduais de IPVA próprias para motos, portais específicos (`MOTO.com.br`, Webmotors/OLX/ML Motos) e checklist presencial sob medida.
- **Consulta FIPE ao vivo com cache O(1) e dupla resiliência:** integração com a **Parallelum FIPE API v2** (primária - inclusive para consultas por código FIPE) e fallback automático para a **BrasilAPI FIPE**, respaldados por cache local em banco de dados (7 dias catálogo, 24h cotações, índice O(1) para metadados oficiais) com estratégia *stale-while-error* e histórico de tendência recente.
- **Modo "Colar Anúncio" 100% local + preservação do formulário:** parser local (Regex/heurísticas) no navegador extrai preço, ano, quilometragem, tipo de veículo e indícios de marca/modelo, além de sinalizar **palavras de alerta** (*leilão*, *sinistro*, *repasse*, *monta*, *moto de app*, *abaixo da FIPE*, *sem garantia*) — sem enviar texto ou URLs de portais terceiros ao servidor.
- **Motor Híbrido Explicável (`heuristic-v1`):** calcula a **Faixa Justa** (*Mínimo / Ideal / Teto*) com base na FIPE, quilometragem, conservação, histórico documentado, Laudo Cautelar e liquidez regional (UF), exibindo o **Termômetro de Oportunidade** e a **decomposição (*waterfall*)** linha a linha em `R$` e `%`.
- **Checagem de Procedência & Interpretador Local de Laudo Cautelar (Nível 2):** bloco opcional na tela do Laudo (mantendo a entrada leve para quem está só "zapeando") com links oficiais `https://` `.gov.br` para o **DETRAN das 27 UFs** e o **Portal SENATRAN**, além de um interpretador 100% local que traduz termos técnicos de laudo (*longarina, pequena/média/grande monta, PT, RENAJUD, gravame, recall*) ignorando negações e recalcula a faixa justa na hora.
- **Dossiê Inteligente com IA v4 (opcional e assíncrono):** resumo executivo, histórico no mercado, **ficha rápida e consumo médio de referência**, **estimativa anual/mensal de seguro** (perfil qualitativo da IA + cálculo determinístico sobre a FIPE), prós e contras, pontos crônicos calibrados por severidade com **botões de vídeos no YouTube e fotos de referência**, e dicas de negociação gerados via Google Gemini, com cache de **30 dias** e **degradação graciosa**.
- **Custos Iniciais Estimados:** projeta IPVA (alíquota estadual de carros ou motos, com nota sobre isenção para baixas cilindradas), taxa de transferência e reserva preventiva (3% do valor).
- **Checklist Interativo de Vistoria Presencial:** listas dedicadas para **carros** e **motos** salvas no aparelho e enriquecidas automaticamente com os pontos crônicos do modelo e seus links visuais.
- **Meus Orçamentos + Backup amigável (100% local):** salve até **20 avaliações** no navegador com apelido personalizado (guardando o Dossiê IA e o Checklist juntos) e faça backup/restauração validado com proteção contra *prototype pollution* para levar entre dispositivos.
- **Relatório Editorial em PDF Vetorial (Individual e Comparativo):** geração sob demanda (*lazy-loaded* com `jsPDF`) de relatórios A4 minimalistas com links clicáveis, ficha rápida/seguro e **Checklist sempre iniciando em página própria**, suportando **Relatório Unificado** ou **Documentos Separados**.
- **Comparador Lado a Lado + Links de Mercado:** compare de **2 a 4 veículos** (inclusive carros e motos lado a lado) destacando melhor oportunidade e menor custo inicial, com atalho direto para incluir o laudo atual e links pré-filtrados para Webmotors, OLX, Mercado Livre, iCarros e MOTO.com.br.

---

## Arquitetura em 2 Velocidades

O projeto adota um **monólito modular** em Python/FastAPI no backend e uma **SPA leve** em React + TypeScript + Vite + Tailwind CSS no frontend, organizados em duas velocidades para garantir resposta instantânea no celular:

```mermaid
flowchart LR
    UI["Frontend SPA\n(React + Vite + Tailwind)"]
    Parser["Parser Local + localStorage\n(Anúncio, Checklist, Comparador)"]
    API["Backend FastAPI\n(/api/v1)"]
    V1["Velocidade 1 — Síncrona (< 300ms cache)\nFIPE + PricingEngine + Custos"]
    V2["Velocidade 2 — Assíncrona (Sob demanda)\nDossiê IA (Gemini + Cache 30d)"]
    DB[("SQLite (MVP) /\nPostgreSQL (Prod)")]

    UI --- Parser
    UI --> API
    API --> V1
    API --> V2
    V1 --> DB
    V2 --> DB
```

| Camada | Stack Principal | Papel |
| :--- | :--- | :--- |
| **Backend** | Python 3.11+ (alvo 3.14), FastAPI, Pydantic v2, SQLAlchemy 2, `httpx`, `google-genai` (opcional) | Catálogo FIPE com cache/fallback, motor explicável (`heuristic-v1`), custos iniciais, telemetria anônima e Dossiê IA. |
| **Frontend** | React 19, TypeScript 5, Vite, Tailwind CSS, Lucide React, `jsPDF` (lazy-loaded) | Interface *mobile-first*, parser local de anúncios, Termômetro, *waterfall*, checklist presencial, comparador, Meus Orçamentos e PDF vetorial com links clicáveis. |
| **Banco de Dados** | SQLite no MVP (`data/avaliador.db`) → PostgreSQL em produção | Cache FIPE, cache do Dossiê IA (30 dias) e telemetria 100% anônima (`anonymous_evaluations`). |

### Documentação Técnica e Decisões Arquiteturais

- [Arquitetura de Software completa](docs/arquitetura.md) — fluxos, estrutura de diretórios, contratos `/api/v1` e modelagem de dados.
- [Design System (Stitch Reference)](docs/design-system.md) — paleta semântica, tipografia, grid responsivo e tom de voz.
- [Guia de Uso e Manutenção](docs/guia-uso-e-manutencao.md) — guia prático para compradores, evolução do motor de preços, versionamento de prompts, atualização de IPVA, migração para PostgreSQL e glossário.
- [Guia de Deploy no Google Cloud Run & PWA](docs/deploy-cloud-run.md) — passo a passo para publicar `autojusto-api` e `autojusto-web` no Free Tier do Cloud Run e instalar como PWA no Android.
- **ADRs (Architecture Decision Records):**
  - [ADR 0001 — Arquitetura Monólito Modular e Stack (FastAPI + React/Vite)](docs/adr/0001-arquitetura-e-stack.md)
  - [ADR 0002 — Motor Híbrido Explicável sem Machine Learning no MVP](docs/adr/0002-motor-hibrido-explicavel-sem-ml-no-mvp.md)
  - [ADR 0003 — Camada de IA Assíncrona com Cache de 30 Dias e Degradação Graciosa](docs/adr/0003-camada-ia-assincrona-com-cache-e-degradacao-graciosa.md)

---

## Como Rodar Localmente (Windows)

### Pré-requisitos

- **Python 3.11+** (recomendado 3.14) disponível no `PATH`
- **Node.js 20+** (recomendado 24) com `npm`
- **PowerShell** (nativo no Windows)
- *(Opcional)* **Docker Desktop** para execução em containers

### Opção 1 — Execução Local (Recomendada para desenvolvimento)

#### 1. Configure o ambiente com o script automatizado

Na raiz do repositório, execute no PowerShell:

```powershell
# Instalação padrão (funciona 100% sem IA)
.\scripts\setup.ps1

# Ou incluindo o SDK opcional do Google Gemini ([ai])
.\scripts\setup.ps1 -WithAI
```

O script `scripts/setup.ps1` é idempotente e faz automaticamente:
- cria `.env` e `frontend/.env` a partir dos respectivos `.env.example` (sem sobrescrever arquivos existentes);
- cria a pasta `data/` para o banco SQLite local;
- cria o ambiente virtual `backend/.venv` e instala as dependências Python;
- executa `npm install` dentro de `frontend/`.

#### 2. Inicie o Backend (FastAPI)

Em um terminal PowerShell na raiz do repositório:

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API disponível em: `http://localhost:8000`
- Health check: `http://localhost:8000/api/v1/health`
- Documentação interativa (Swagger/OpenAPI): `http://localhost:8000/docs`

#### 3. Inicie o Frontend (React + Vite)

Em um **segundo** terminal PowerShell na raiz do repositório:

```powershell
cd frontend
npm run dev
```

- Aplicação web disponível em: `http://localhost:5173`

---

### Opção 2 — Execução com Docker Compose

Se preferir subir backend e frontend juntos em containers:

```powershell
# Opcional: garanta que .env existe (copie .env.example se quiser customizar variáveis)
Copy-Item .env.example .env

# Constrói e sobe os serviços
docker compose up --build
```

- **Frontend:** `http://localhost:5173`
- **Backend:** `http://localhost:8000`
- O banco SQLite local é persistido no volume `./data:/app/data`.

> **Dica (Docker com IA):** por padrão o container do backend instala apenas as dependências base. Para incluir o SDK `google-genai` na imagem, construa com `--build-arg INSTALL_EXTRAS="[ai]"` (ou configure o `build.args` em um arquivo local `docker-compose.override.yml`, que já está no `.gitignore`).

---

## Configurando a Camada Opcional de IA (Google Gemini)

> **O AutoJusto funciona 100% sem IA configurada.** Se `GEMINI_API_KEY` ficar vazia no `.env`, toda a experiência principal — consulta FIPE, Faixa Justa, Termômetro, decomposição, alertas de risco, custos iniciais, checklist e comparador — continua operando normalmente. Apenas o cartão do Dossiê Inteligente exibe um aviso amigável de indisponibilidade temporária (*degradação graciosa*).

Para ativar o **Dossiê Inteligente**:

1. Instale o extra opcional de IA no backend:
   ```powershell
   .\scripts\setup.ps1 -WithAI
   ```
2. Edite o arquivo `.env` na raiz do projeto (nunca commite este arquivo):
   ```dotenv
   GEMINI_API_KEY=sua_chave_aqui
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
3. Reinicie o servidor backend. Você pode confirmar que a IA está ativa verificando `"ai_enabled": true` em `GET http://localhost:8000/api/v1/health`. Caso o modelo principal oscile com `503`, o cliente aciona automaticamente o fallback `gemini-3.1-flash-lite`.

*(Opcional)* Para ampliar o limite diário da API FIPE primária (~1.000 req/dia), você também pode informar `FIPE_API_TOKEN` no `.env` do backend. Nunca coloque chaves ou tokens em `frontend/.env`, pois variáveis `VITE_*` são públicas no navegador.

---

## Testes, CI (GitHub Actions) e Verificações de Qualidade

O repositório conta com pipeline automatizado de **Integração Contínua** em [`.github/workflows/ci.yml`](.github/workflows/ci.yml), executando em paralelo a cada *push* ou *Pull Request* para `main`:
- **Job Backend (Python 3.12):** `ruff check`, `ruff format --check` e `pytest` (**77 testes**).
- **Job Frontend (Node.js 22):** `npm ci`, `npm run lint` (`eslint` + `tsc --noEmit`), `vitest` (**81 testes**) e `vite build`.

### Verificação Completa Local (Backend + Frontend)

Na raiz do repositório:

```powershell
.\scripts\check.ps1
```

Esse comando executa sequencialmente (**158 testes automatizados**: `77` backend + `81` frontend):
1. `ruff check .` (lint Python no backend)
2. `ruff format --check .` (formatação Python no backend)
3. `pytest` (testes unitários e de integração do backend)
4. `npm run lint` (lint TypeScript/React no frontend)
5. `npm test -- --run` (testes Vitest no frontend)
6. `npm run build` (validação de build de produção do frontend)

### Executando Individualmente

```powershell
# Backend — Testes unitários e de integração (pytest)
cd backend
.\.venv\Scripts\pytest.exe

# Backend — Lint e formatação (ruff)
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\ruff.exe format --check .
```

```powershell
# Frontend — Testes unitários e de componentes (Vitest)
cd frontend
npm test -- --run

# Frontend — Lint e build de produção
npm run lint
npm run build
```

---

## Estrutura Geral do Repositório

```text
Avaliador_carros_usados/
├── .github/workflows/ci.yml   # Pipeline CI (Ruff + Pytest + ESLint + Vitest + Build)
├── README.md                  # Visão geral, demo ao vivo, screenshots e guia rápido
├── CHANGELOG.md               # Histórico de versões
├── .env.example               # Modelo de variáveis de ambiente do projeto
├── docker-compose.yml         # Ambiente integrado Backend + Frontend
├── docs/
│   ├── screenshots/           # Capturas reais Mobile e Desktop usadas no README
│   ├── arquitetura.md         # Arquitetura detalhada, contratos API e banco
│   ├── design-system.md       # Referência visual, cores, tipografia e voz
│   ├── guia-uso-e-manutencao.md # Guia do comprador, manutenção e glossário
│   ├── deploy-cloud-run.md    # Guia de deploy em Cloud Run + PWA
│   └── adr/                   # Registros de decisões arquiteturais (0001–0003)
├── scripts/
│   ├── setup.ps1              # Setup automatizado local (Windows/PowerShell)
│   └── check.ps1              # Rotina completa de lint, testes e build
├── backend/                   # API FastAPI, domínio de preços/custos e testes
│   ├── pyproject.toml         # Dependências, extras ([ai], [postgres], [dev]) e config ruff/pytest
│   ├── Dockerfile             # Imagem Python 3.14 slim com usuário não-root
│   ├── app/                   # api/, core/, schemas/, domain/, services/, integrations/, db/
│   └── tests/                 # unit/ e integration/ (77 testes)
├── frontend/                  # SPA React + TypeScript + Vite + Tailwind CSS + PWA
│   ├── .env.example           # Variável pública VITE_API_BASE_URL
│   ├── Dockerfile             # Multi-stage dev (Vite não-root) e prod (Nginx unprivileged)
│   ├── nginx.conf             # Fallback SPA e cabeçalhos de segurança (CSP, X-Frame-Options)
│   ├── public/                # manifest.webmanifest, sw.js e ícones PWA
│   └── src/                   # components/, data/, hooks/, pages/, services/, types/, utils/ (incl. pdf/)
└── data/                      # Banco SQLite local em runtime (ignorado no Git)
```

---

## Privacidade (LGPD), Segurança e Aviso Ético

### Privacidade e LGPD
- **Uso anônimo no protótipo:** o aplicativo funciona sem exigir dados pessoais sensíveis.
- **Zero coleta de PII:** o sistema não solicita nem armazena nome, CPF, e-mail, telefone, placa, RENAVAM, endereço IP, texto de anúncios ou laudos cautelares colados.
- **Dados do usuário ficam no dispositivo:** o comparador (até 4 veículos), **Meus Orçamentos** (até 20 avaliações com backup `.json`) e o checklist de vistoria presencial são salvos exclusivamente no `localStorage` do navegador (e o rascunho da busca no `sessionStorage`).
- **Telemetria estritamente anônima:** apenas metadados agregados da avaliação (modelo FIPE, ano, UF, km, faixa justa e veredito) são registrados em `anonymous_evaluations` para futura calibração do motor.

### Segurança por Design
- **Anti-SSRF:** o backend nunca acessa URLs fornecidas pelo usuário; o parser de anúncio roda 100% no navegador.
- **Anti-*Prompt Injection*:** a camada de IA recebe apenas campos estruturados validados da Tabela FIPE (`fipe_code`, `brand`, `model`, `model_year`, `fuel`) — jamais texto livre de anúncios.
- **Segredos protegidos:** `GEMINI_API_KEY` e `FIPE_API_TOKEN` residem apenas no `.env` do backend (ignorado no Git) e nunca aparecem em logs ou respostas HTTP.
- **Proteção contra abuso:** *rate limiting* por IP (`RATE_LIMIT_PER_MINUTE=60` geral; limite mais restrito em `POST /api/v1/dossier`) e CORS restrito via `CORS_ORIGINS`. Em produção atrás de *reverse proxy* confiável, utilize a variável opcional `TRUSTED_PROXY_IPS` para resolver corretamente o IP de origem do cliente.

### Aviso Ético e Limites de Responsabilidade
> **Importante:** o **AutoJusto** é uma ferramenta de **apoio à decisão e negociação**. As estimativas de Faixa Justa, custos iniciais e o Dossiê Inteligente gerado por IA **não substituem** uma vistoria mecânica presencial feita por profissional de confiança, a consulta oficial de débitos/restrições no DETRAN/SENATRAN nem a emissão de um **Laudo Cautelar certificado**.
