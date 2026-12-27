# Changelog

Todas as mudanças notáveis deste projeto são documentadas neste arquivo.

O formato segue as recomendações de [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/)
e o versionamento adota [Versionamento Semântico (SemVer)](https://semver.org/lang/pt-BR/).

## [0.4.0] - 2026-12-27

Preparação completa da **Etapa 1 Mobile & Nuvem**: **PWA Instalável** (Android/iOS) e containers prontos para **Google Cloud Run**.

### Adicionado

- **PWA Instalável (`frontend/public/`, `frontend/src/`):**
  - Manifesto completo (`manifest.webmanifest`), ícones PNG oficiais do AutoJusto (`192x192`, `512x512`, `maskable-512` e `apple-touch-icon`), meta tags mobile e **Service Worker seguro** (`sw.js`, sem cache de `/api/` nem `/config.js`).
  - Hook `usePwaInstall` e botão discreto **"Instalar app"** no rodapé quando suportado pelo navegador.
- **Google Cloud Run Ready (`backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `frontend/nginx-entrypoint.sh`):**
  - `backend/Dockerfile`: instala `[ai]` por padrão e respeita porta dinâmica `${PORT:-8000}` do Cloud Run mantendo usuário não-root e `--no-access-log`.
  - `frontend/Dockerfile` + `nginx-entrypoint.sh`: injeção segura em *runtime* da variável `API_BASE_URL` via `/tmp/config.js` (compatível com Nginx não-root `USER 101`, CSP estrito e deploy direto do GitHub), mais timeout padrão de `30s` em `api.ts` para folga de *cold start*.
  - Guia passo a passo completo em `docs/deploy-cloud-run.md` (Console Web + Cloud Shell) e `.gitattributes` travando LF em scripts shell/Dockerfiles.
- **Qualidade e Testes:**
  - Suíte ampliada para **121 testes automatizados** (`71` backend + `50` frontend).

## [0.3.1] - 2026-12-27

Migração da exportação para **PDF Vetorial Nativo** com download direto, links clicáveis garantidos e rodada completa de **Quality Gate escrutinador (QA + AppSec)**.

### Melhorado e Corrigido

- **PDF Vetorial Real com Download Direto (`pdfGenerator.ts` com `jspdf` + `jspdf-autotable`):**
  - Substituída a dependência do diálogo de impressão do SO por geração client-side 100% vetorial, garantindo **links `/URI` nativamente clicáveis** (YouTube, Google Imagens e portais) em qualquer navegador/leitor, texto selecionável e nome automático exato no padrão `AutoJusto_<marca>_<orcamento>_<DD-MM-AAAA>.pdf`.
  - Seção de IA renomeada para **`3. Avaliação AutoJusto IA`**, caixinhas vetoriais desenhadas no checklist (sem quebras de colchetes), quebra de linha segura em títulos longos de pontos crônicos, respiro editorial de apelido/links e paginação `Página X de Y`.
  - **Code-splitting dinâmico** do `jsPDF` reduzindo o bundle inicial do frontend de `888 kB` para `446 kB` (`0` warnings no Vite).
- **Qualidade e Segurança (QA + AppSec APROVADOS):**
  - Ordenação canônica única `sortChronicIssues` garantindo sincronização 100% dos itens marcados no Checklist entre tela e PDF.
  - Hardening completo do importador de backup `.json` (reviver anti-*Prototype Pollution*, validação de tamanho antes de leitura e reconstrução estrita por allowlist), bloqueio de *open redirect* em `isSafeVisualReferenceUrl` e validação de `tipoVeiculo` na BrasilAPI.
  - Precisão aprimorada em `adParser.ts` (anúncios com *"aceito moto na troca"* e *"queda de preço"*) e alinhamento da média de `9.000 km/ano` para motos.
  - Suíte ampliada para **118 testes automatizados** (`71` backend + `47` frontend) com **0 vulnerabilidades de produção** (`npm audit --omit=dev`).

## [0.3.0] - 2026-12-26

Persistência local de orçamentos (com backup `.json`) e geração de **Relatórios em PDF Editoriais** (Individual e Comparativo).

### Adicionado

- **Meus Orçamentos (`localStorage` + Backup `.json`):**
  - Tela dedicada **Meus Orçamentos** (`SavedBudgetsView.tsx`) acessível pelo cabeçalho (`Orçamentos (N)`), salvando até **20 avaliações** completas no dispositivo — incluindo apelido opcional (até 60 caracteres), Dossiê IA já carregado e vínculo com o Checklist.
  - Ações rápidas por orçamento: abrir laudo instantaneamente, enviar para o Comparador, editar apelido inline, gerar PDF individual e excluir.
  - **Exportar / Importar backup (`.json`)** com validação defensiva rigorosa (limite de 1 MB, checagem de schema, sanitização de URLs por allowlist e mesclagem sem duplicatas), facilitando migrar orçamentos entre PC e smartphone sem exigir conta nem servidor.
- **Relatório PDF Editorial A4 (`PrintableReport.tsx` + `@media print`):**
  - Layout editorial minimalista e 100% vetorial (texto selecionável, links clicáveis, quebras de página limpas e nome de arquivo sugerido automaticamente), exibindo diagnóstico FIPE, Faixa Justa, decomposição passo a passo, alertas/laudo cautelar, Dossiê IA completo, custos iniciais, Checklist presencial com itens marcados (`[✓]`/`[ ]`) e aviso ético.
  - **Exportação no Comparador (`ExportPdfModal.tsx`):** permite selecionar quais veículos incluir e alternar entre **Relatório Unificado (1 documento completo)** — quadro comparativo lado a lado seguido das fichas detalhadas em páginas próprias — ou **Documentos Separados (por veículo)** como pesquisas isoladas.
- **Qualidade e Testes:**
  - Suíte ampliada para **109 testes automatizados** (`70` backend + `39` frontend).

## [0.2.0] - 2026-12-26

Evolução funcional do **AutoJusto** com suporte completo a **Motos**, maior profundidade no Dossiê IA e refinamentos de usabilidade.

### Adicionado

- **Suporte Completo a Motos (`cars` | `motorcycles`):**
  - Seletor `Carros` / `Motos` na tela inicial, consultas FIPE de motocicletas (`Parallelum v2` + fallback `BrasilAPI` com isolamento de cache por tipo de veículo) e badge discreto `Carro` / `Moto` no Laudo, Checklist e Comparador.
  - Regras de domínio dedicadas para motos: referência de `9.000 km/ano` (faixa neutra `5.000–12.000 km/ano`), alíquotas reais de IPVA de motos nas 27 UFs (ex.: SP 2%) com aviso de possível isenção para baixas cilindradas, links de busca para portais de motos (Webmotors Motos, OLX Motos, Mercado Livre Motos e MOTO.com.br) e **Checklist Presencial de Motos** (18 itens específicos de chassi/quedas, kit relação, bengalas, pneus/freios e test-drive).
  - Parser local de anúncios (`adParser.ts`) com detecção automática de marcas/modelos e alertas típicos de motos, além de micro-migração SQLite idempotente para `anonymous_evaluations.vehicle_type`.
- **Links Visuais Cirúrgicos nos Pontos Crônicos (custo extra zero):**
  - Gerador determinístico no backend (`backend/app/domain/visual_links.py`) criando links sanitizados de **YouTube** e **Google Imagens** a partir de `visual_search_query` estruturada da IA, exibidos na aba *Pontos Crônicos* e nos itens críticos do *Checklist Presencial*.
- **Dossiê IA v3 com Alerta Crítico e Resiliência:**
  - Explicações dos pontos crônicos calibradas por severidade (*alta*, *média*, *baixa*), ordenação automática do mais crítico ao mais leve e cartão-alerta compacto na aba *Resumo & Mercado* com atalho direto para *Pontos Crônicos*.
  - Atualização do modelo padrão para `gemini-3.5-flash-lite` com fallback automático para `gemini-3.1-flash-lite` em picos transitórios.
- **Preservação de Rascunho do Formulário:**
  - Persistência do formulário na sessão (`sessionStorage`) ao navegar entre telas, acompanhada de instrução amigável e botão explícito **"Limpar pesquisa"**.
- **Qualidade e Testes:**
  - Suíte ampliada para **104 testes automatizados** (`70` backend + `34` frontend).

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
