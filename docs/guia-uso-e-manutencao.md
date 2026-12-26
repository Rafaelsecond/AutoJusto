# Guia de Uso e Manutenção — AutoJusto

Este guia reúne duas perspectivas complementares:

1. **Para compradores:** como extrair o máximo do **AutoJusto** em 30 segundos, durante a negociação e na vistoria presencial no celular.
2. **Para desenvolvedores e manutenção futura:** como ajustar o motor de preços, evoluir para Machine Learning na v2, versionar prompts de IA, atualizar alíquotas de IPVA, migrar para PostgreSQL e consultar o glossário técnico do projeto.

---

## Parte 1 — Guia Prático para Compradores

### 1. O Fluxo de 30 Segundos

O AutoJusto foi pensado para responder rápido se um carro anunciado está em **preço justo**, se é uma **boa oportunidade** ou se há **sinais de risco** — tudo sem criar conta.

1. **Escolha como informar o veículo:**
   - **Aba "Buscar na FIPE":** selecione `Marca` → `Modelo` → `Ano/Combustível` nos menus pesquisáveis.
   - **Aba "Colar Anúncio":** copie o texto do anúncio (descrição, título, preço, km) e cole no campo de texto.
2. **Complete o perfil do carro:**
   - Informe **Quilometragem (km)**, **UF** (estado) e, se souber, o **preço pedido** pelo vendedor.
   - Marque o estado geral de **Conservação** (`Excelente`, `Bom`, `Regular` ou `Precisa de reparos`).
   - Ative os itens de **Histórico** que puder comprovar (único dono, revisões em dia, manual e chave reserva).
   - Informe o status do **Laudo Cautelar** (`Não feito`, `Aprovado`, `Aprovado com apontamentos` ou `Reprovado`) e eventuais apontamentos conhecidos.
3. **Clique para avaliar:** o resultado numérico (FIPE, Faixa Justa, Termômetro, Decomposição e Custos Iniciais) aparece imediatamente; o **Dossiê Inteligente com IA** (quando ativado) carrega em seguida sem travar a tela.

---

### 2. Aproveitando o Modo "Colar Anúncio" com Segurança

- O parser de anúncios executa **100% no seu navegador** (`frontend/src/utils/adParser.ts`): o texto colado nunca é enviado ao servidor e o aplicativo nunca acessa links externos em seu nome.
- Ao clicar em **"Extrair dados"**, o AutoJusto tenta preencher automaticamente preço pedido, ano, quilometragem e pistas de marca/modelo — sempre permitindo que você confira e ajuste antes de avaliar.
- **Fique atento às palavras de alerta detectadas automaticamente:** termos como *leilão*, *sinistro*, *repasse*, *monta*, *recuperado*, *abaixo da FIPE* ou *sem garantia* disparam avisos preventivos. Se aparecerem no anúncio, reflita esse fato no campo de **Laudo Cautelar** para obter uma Faixa Justa realista.

---

### 3. Como Interpretar o Resultado e Negociar Melhor

#### Termômetro de Oportunidade
Compara o preço pedido com o **Valor Ideal** estimado para o perfil específico daquele veículo:

| Faixa no Termômetro | Significado prático |
| :--- | :--- |
| **Suspeito (muito abaixo)** | Preço pedido abaixo de `78%` do valor ideal. Exige atenção redobrada: desconfie de golpe, sinistro não declarado, leilão oculto ou pendência grave de documentação/motor. |
| **Excelente oportunidade** | Entre `78%` do ideal e o piso da Faixa Justa. Vale priorizar a visita e checar documentação/laudo rapidamente. |
| **Preço justo** | Dentro da Faixa Justa (`95%` a `104%` do ideal). Condizente com o mercado para o estado informado. |
| **Acima do mercado** | Entre o teto da Faixa Justa e `112%` do ideal. Há margem clara para contraproposta usando os itens da decomposição. |
| **Caro** | Acima de `112%` do ideal. Só costuma se justificar em casos excepcionais de raridade ou pacotes opcionais muito acima da média. |

#### Decomposição Explicável (*Waterfall*)
Mostra **cada fator somado ou descontado** sobre a Tabela FIPE (em `%` e `R$`): quilometragem acima ou abaixo da média esperada (`~13.500 km/ano`), conservação, histórico documentado, apontamentos do laudo cautelar e liquidez regional da UF. Use essas linhas como argumentos objetivos na conversa com o vendedor.

#### Custos Iniciais e Dossiê IA
- **Custos Iniciais:** some ao preço de compra o **IPVA estimado da UF**, a **taxa de transferência** e a **reserva preventiva de 3%** (para revisão inicial, óleo, filtros, correias ou pequenos ajustes pós-compra).
- **Dossiê Inteligente (opcional):** leia especialmente as abas de **Pontos Crônicos** (ordenados por severidade) e **Dicas de Negociação** antes de visitar o carro.
- **Conferir Anúncios Reais:** use os atalhos diretos para Webmotors, OLX, Mercado Livre e iCarros para validar a oferta real daquele modelo/ano no mercado hoje.

---

### 4. Usando o Checklist Presencial no Celular

Na hora de ver o carro pessoalmente, abra a aba **Checklist de Vistoria** no smartphone:

- Os itens são organizados em cinco blocos práticos: **Documentação**, **Lataria/Estrutura**, **Mecânica/Motor**, **Interior/Elétrica** e **Test-Drive**.
- Quando o **Dossiê IA** está disponível, os **Pontos Crônicos específicos daquele modelo/ano** são inseridos automaticamente no checklist para você não esquecer de verificá-los na frente do carro.
- Seu progresso é salvo automaticamente no navegador (`localStorage`) do próprio celular — mesmo se você fechar a aba ou ficar sem sinal na garagem durante a vistoria.

---

### 5. Comparando até 4 Carros Lado a Lado

Quando estiver em dúvida entre anúncios diferentes:

1. Após avaliar cada carro, clique em **Adicionar ao Comparador**.
2. Acompanhe o contador no topo da tela (limite de **4 veículos**).
3. Abra o **Comparador** para ver lado a lado: preço pedido, Faixa Justa, diferença percentual, custos iniciais estimados e alertas de risco.
4. O AutoJusto destaca automaticamente a **melhor oportunidade** e o **menor custo total estimado**. Tudo fica salvo apenas no seu navegador (`localStorage`).

> **Lembrete ético:** o AutoJusto apoia sua análise e negociação, mas **não substitui** a inspeção de um mecânico de confiança, a consulta de débitos/restrições no DETRAN/SENATRAN nem um **Laudo Cautelar certificado**.

---

## Parte 2 — Guia de Manutenção e Evolução (Desenvolvedor)

Esta seção documenta os pontos de extensão mais comuns previstos na arquitetura do backend (`backend/app/`). Antes de alterar qualquer regra de negócio, consulte também [`docs/arquitetura.md`](./arquitetura.md) e os ADRs em [`docs/adr/`](./adr/).

---

### 1. Ajustar Pesos e Regras do `HeuristicPricingEngine` (`heuristic-v1`)

A lógica de precificação mora em `backend/app/domain/pricing.py` — camada de domínio pura, sem dependência de FastAPI, SQLAlchemy ou HTTP. Esse módulo concentra o protocolo `PricingStrategy`, os *dataclasses* `PricingInput`/`PricingOutput`, as constantes de peso e a implementação `HeuristicPricingEngine`:

- **Constantes e pesos (`backend/app/domain/pricing.py`):**
  - Referência de quilometragem anual (`EXPECTED_KM_PER_YEAR = 13_500`, faixa neutra `10_000`–`16_000 km/ano`, limites `MAX_LOW_KM_BONUS_PCT = 5.0` e `MAX_HIGH_KM_PENALTY_PCT = 18.0`).
  - Ajustes de conservação (`CONDITION_ADJUSTMENTS`: `excelente: +4%`, `bom: 0%`, `regular: -7%`, `precisa_reparos: -15%`).
  - Bônus de histórico (único dono `+2%`, revisões em dia `+2,5%`, manual/chave reserva `+1%`).
  - Penalidades de Laudo Cautelar (`INSPECTION_FLAG_PENALTIES`: `retoque_pintura: -3%`, `motor_cambio_obs: -8%`, `estrutural: -18%`, `leilao: -20%`, `sinistro: -25%`, `adulteracao_km: -30%`; `aprovado: +1,5%`; `reprovado`: piso `-25%`).
  - Fatores regionais por UF (`REGIONAL_UF_ADJUSTMENTS`, entre `-2%` e `+2%`) e limites globais de ajuste (`MIN_TOTAL_ADJUSTMENT_PCT = -55.0` e `MAX_TOTAL_ADJUSTMENT_PCT = 15.0`).
- **Implementação do cálculo (`HeuristicPricingEngine` em `backend/app/domain/pricing.py`):**
  - Calcula `ideal_brl` (arredondado para múltiplo de R$ 100), `min_brl` (`ideal * 0.95`), `max_brl` (`ideal * 1.04`), gera o `waterfall`, classifica o Termômetro e emite `risk_alerts`.

#### Boas práticas ao calibrar pesos
1. **Edite as constantes no topo de `backend/app/domain/pricing.py`** (evite números mágicos soltos dentro dos métodos).
2. **Mantenha os limites globais (`[-55%, +15%]`)** para impedir resultados absurdos em combinações extremas de flags.
3. **Atualize `engine_version`** (ex.: de `"heuristic-v1"` para `"heuristic-v1.1"`) sempre que mudar pesos relevantes — assim os registros em `anonymous_evaluations` permitem comparar a performance das versões historicamente.
4. **Atualize e rode os testes unitários:**
   ```powershell
   cd backend
   .\.venv\Scripts\pytest.exe tests/unit
   ```
   E valide o projeto inteiro com `.\scripts\check.ps1`.

---

### 2. Plugar um Modelo de Machine Learning na v2 via `PricingStrategy`

Conforme registrado no [`ADR 0002`](./adr/0002-motor-hibrido-explicavel-sem-ml-no-mvp.md), o motor de precificação foi isolado atrás do contrato `PricingStrategy` (`typing.Protocol`) em `backend/app/domain/pricing.py`.

Isso significa que o `EvaluationService`, os endpoints `/api/v1/evaluations` e o frontend **não dependem** de `HeuristicPricingEngine` — eles dependem apenas do protocolo.

#### Passo a passo para introduzir ML na v2

1. **Coleta e preparo de base:** utilize os registros anônimos de `anonymous_evaluations` (combinados futuramente com dados reais de fechamento/parcerias) para treinar e validar um modelo tabular (ex.: `LightGBM`, `XGBoost` ou `scikit-learn`) que estime o delta percentual sobre a Tabela FIPE.
2. **Crie uma nova estratégia:** adicione, por exemplo, `backend/app/domain/hybrid_ml_pricing.py` implementando a mesma assinatura de `PricingStrategy` (definida em `backend/app/domain/pricing.py`):
   - Entrada: `PricingInput` (dados estruturados do veículo + valor FIPE).
   - Saída: `PricingOutput` contendo `fair_price` (com `engine_version="hybrid-ml-v2"`), `opportunity`, `waterfall` e `risk_alerts`.
3. **Preserve a explicabilidade:** mesmo usando ML, mantenha o preenchimento do `waterfall` (por exemplo, combinando contribuições SHAP agrupadas por categoria — quilometragem, conservação, histórico, laudo e região — ou usando o ML como ajuste calibrado sobre a heurística) e preserve as regras determinísticas de segurança para flags críticas (`leilao`, `sinistro`, `estrutural`, `adulteracao_km`).
4. **Injete a estratégia no `EvaluationService`:** selecione entre `HeuristicPricingEngine` e `HybridMlPricingEngine` via configuração/feature flag em `backend/app/main.py` e `.env` (mantendo o motor heurístico como fallback instantâneo caso o artefato do modelo falhe ao carregar).
5. **Adicione testes comparativos:** crie testes de regressão garantindo invariantes básicos (ex.: carro com sinistro nunca vale mais que o mesmo carro com laudo aprovado; valores respeitam limites mínimos e máximos).

---

### 3. Versionar Prompts do Dossiê IA (`prompt_version`)

O Dossiê Inteligente utiliza a tabela `ai_dossier_cache` com TTL de **30 dias** e chave única composta por:

```text
(fipe_code, model_year, fuel, prompt_version)
```

Essa modelagem (detalhada no [`ADR 0003`](./adr/0003-camada-ia-assincrona-com-cache-e-degradacao-graciosa.md)) existe justamente para tornar a evolução de prompts segura e sem manutenção manual no banco.

#### Como atualizar o prompt e invalidar cache de forma limpa
1. Edite as instruções do prompt ou o formato esperado em `backend/app/integrations/gemini_client.py` (mantendo **sempre** entrada estritamente estruturada — nunca texto livre de anúncio — e saída JSON validada por Pydantic v2).
2. Incremente a versão do prompt (`dossier_prompt_version` em `backend/app/core/config.py`, ou via variável `DOSSIER_PROMPT_VERSION` no `.env`, ex.: de `"v1"` para `"v2"`), utilizada na consulta/gravação do cache em `backend/app/services/dossier_service.py`.
3. **Por que isso é melhor que apagar a tabela?**
   - Novas requisições passam a buscar `"v2"`, gerando dossiês atualizados automaticamente.
   - Não exige `DELETE` manual em produção nem interrompe o serviço.
   - Se precisar fazer rollback para `"v1"`, os registros antigos ainda dentro do TTL de 30 dias voltam a ser aproveitados sem custo extra de tokens.
4. Valide que o contrato Pydantic `DossierResponse` continua compatível e rode `.\scripts\check.ps1`.

---

### 4. Atualizar Alíquotas de IPVA por UF

As estimativas de IPVA, taxas de transferência e reserva preventiva ficam isoladas no módulo `backend/app/domain/costs.py`:

- **Alíquotas por estado:** dicionário `IPVA_RATES_BY_UF`
- **Taxas de transferência/vistoria por estado:** dicionário `TRANSFER_FEES_BY_UF`
- **Cálculo consolidado:** função `calculate_initial_costs` (IPVA estimado + taxa de transferência da UF + reserva preventiva `PREVENTIVE_RESERVE_RATE = 0.03`)

#### Rotina recomendada de atualização (anual)
1. Confira as alíquotas oficiais vigentes para automóveis de passeio nas Secretarias da Fazenda (SEFAZ) de cada UF (atenção a estados com alíquotas diferenciadas por tipo de combustível ou faixa de valor — documente em comentário a regra média adotada).
2. Atualize `IPVA_RATES_BY_UF` em `backend/app/domain/costs.py`, garantindo que todas as **27 UFs** (`AC` a `TO`) estejam presentes.
3. Atualize os valores de referência em `TRANSFER_FEES_BY_UF` no mesmo arquivo, se necessário.
4. Execute os testes unitários do domínio de custos:
   ```powershell
   cd backend
   .\.venv\Scripts\pytest.exe tests/unit
   ```

---

### 5. Migrar de SQLite para PostgreSQL trocando `DATABASE_URL`

No MVP local, o AutoJusto usa **SQLite** (`sqlite:///./data/avaliador.db`) por simplicidade e zero infraestrutura externa. Como a persistência é feita com **SQLAlchemy 2**, a migração para **PostgreSQL** em produção não exige reescrever queries nem repositórios.

#### Passo a passo da migração

1. **Instale o driver PostgreSQL (`psycopg` v3):**
   O `backend/pyproject.toml` já declara o extra opcional `[postgres]`:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m pip install -e ".[postgres]"
   # Ou com IA e dev:
   .\.venv\Scripts\python.exe -m pip install -e ".[dev,ai,postgres]"
   ```
   *(Em Docker, utilize `--build-arg INSTALL_EXTRAS="[postgres]"` ou `"[ai,postgres]"` no build do backend.)*

2. **Provisione o banco PostgreSQL** (gerenciado ou container) com um usuário dedicado com privilégios mínimos apenas sobre o database da aplicação.

3. **Atualize `DATABASE_URL` no `.env` (ou variáveis do provedor de nuvem):**
   ```dotenv
   APP_ENV=production
   DATABASE_URL=postgresql+psycopg://usuario:senha@host:5432/avaliador
   CORS_ORIGINS=https://seu-dominio.com.br
   # Opcional (atrás de reverse proxy confiável):
   # TRUSTED_PROXY_IPS=127.0.0.1,10.0.0.1
   ```

4. **Adote Alembic para migrações versionadas (recomendado ao ir para produção):**
   - No MVP local com SQLite, a inicialização automática cria as tabelas (`fipe_cache`, `ai_dossier_cache`, `anonymous_evaluations`).
   - Em produção com PostgreSQL e múltiplas instâncias, introduza `alembic` para versionar alterações de schema com segurança e zero perda de dados.

5. **Valide a conectividade:**
   - Suba a API e verifique `GET /api/v1/health` confirmando `"database": "ok"`.
   - Note que `fipe_cache` e `ai_dossier_cache` são caches descartáveis (serão repovoados sob demanda); apenas `anonymous_evaluations` precisa ser migrada caso você deseje preservar histórico analítico anterior.

---

## Parte 3 — Glossário Rápido para Estudo Contínuo

| Termo | Explicação em português simples |
| :--- | :--- |
| **ADR (*Architecture Decision Record*)** | Documento curto que registra uma decisão técnica importante, o contexto, as alternativas descartadas e as consequências — evitando esquecer o *porquê* daqui a meses. |
| **Arquitetura em 2 Velocidades** | Estratégia de separar o que precisa ser instantâneo (Velocidade 1: FIPE em cache + cálculo matemático) do que demora alguns segundos (Velocidade 2: geração de texto com IA), entregando resultado imediato ao usuário. |
| **Assimetria de Informação** | Situação de mercado em que o vendedor sabe muito mais sobre o estado real e o preço justo do carro do que o comprador — o problema central que o AutoJusto busca reduzir. |
| **Cache com TTL** | Guardar temporariamente o resultado de uma consulta lenta ou externa (como FIPE ou Gemini) por um tempo de validade (*Time To Live*, ex.: 24h ou 30 dias) para responder muito mais rápido e economizar cota. |
| **CORS (*Cross-Origin Resource Sharing*)** | Regra de segurança do navegador que controla quais endereços de frontend (ex.: `http://localhost:5173`) têm permissão para consumir a API do backend (`http://localhost:8000`). |
| **Degradação Graciosa** | Capacidade de um sistema continuar útil e estável quando um recurso opcional falha ou está desativado — no AutoJusto, a ausência da chave Gemini não quebra a avaliação FIPE. |
| **Laudo Cautelar** | Vistoria técnica feita por empresa credenciada que verifica chassi, motor, histórico de leilão, sinistro, repinturas e danos estruturais de um veículo usado. |
| **LGPD / PII** | **Lei Geral de Proteção de Dados** e *Personally Identifiable Information* (dados que identificam uma pessoa, como CPF, e-mail, placa ou IP). Não coletar PII reduz risco jurídico e protege a privacidade do usuário. |
| **Monólito Modular** | Backend em uma única aplicação (fácil de rodar, testar e implantar), mas internamente bem separado em módulos independentes (`api`, `domain`, `services`, `integrations`, `db`). |
| **Motor Heurístico vs. Machine Learning** | O **heurístico** aplica regras explícitas e transparentes definidas por especialistas (ideal para o MVP); o **Machine Learning** aprende padrões estatísticos a partir de grandes bases de dados reais (planejado para a v2). |
| **Padrão Strategy (`PricingStrategy`)** | Padrão de projeto que define uma interface comum (`Protocol`) para diferentes algoritmos, permitindo trocar o motor heurístico por um modelo híbrido de ML sem alterar o restante da aplicação. |
| ***Prompt Injection*** | Ataque em que texto malicioso digitado por um usuário tenta manipular as instruções internas de uma IA. Mitigado no AutoJusto porque o endpoint de IA só aceita metadados estruturados da FIPE. |
| **Rate Limiting** | Limite de requisições por minuto para cada cliente/IP, protegendo o backend contra sobrecarga, abuso automatizado e consumo indevido de cota de APIs externas. |
| **SPA (*Single Page Application*)** | Aplicação web (como React + Vite) que carrega a interface uma vez e atualiza a tela dinamicamente via chamadas JSON à API, com sensação ágil de aplicativo nativo. |
| **SSRF (*Server-Side Request Forgery*)** | Vulnerabilidade em que um atacante faz o servidor acessar URLs arbitrárias ou redes internas. Eliminada no AutoJusto porque o modo "Colar Anúncio" roda 100% no navegador, sem *scraping* no backend. |
| ***Stale-While-Error*** | Técnica de resiliência de cache: se a API externa (FIPE) estiver fora do ar, o sistema serve o último dado guardado no banco sinalizando `stale: true`, em vez de travar com erro. |
| **Tabela FIPE** | Referência nacional da Fundação Instituto de Pesquisas Econômicas com o preço médio de mercado de veículos no Brasil, usada como ponto de partida do AutoJusto. |
| ***Waterfall* (Decomposição)** | Visualização passo a passo que mostra como o preço parte de um valor base (Tabela FIPE) e sobe ou desce conforme cada fator (km, conservação, histórico, laudo, UF) até chegar ao valor justo. |
