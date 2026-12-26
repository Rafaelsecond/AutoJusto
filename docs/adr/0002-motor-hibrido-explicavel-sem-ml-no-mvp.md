# ADR 0002 — Motor Híbrido Explicável sem Machine Learning no MVP

- **Status:** Aceito
- **Data:** 2026-12-26
- **Decisores:** Arquiteto de Software & Fundação (Equipe Um)

## Contexto

O coração do produto é responder ao comprador se um carro usado está em preço justo, é uma boa oportunidade ou parece suspeito. Há duas abordagens principais para precificação:

1. Treinar um modelo de Machine Learning (regressão sobre anúncios/vendas) desde o MVP.
2. Construir um motor heurístico determinístico baseado na Tabela FIPE + fatores objetivos do veículo, projetado para ser substituído ou combinado com ML futuramente.

No estágio inicial (MVP), não dispomos de uma base proprietária de **preços reais de fechamento** (anúncios públicos trazem apenas preços pedidos, muitas vezes inflados ou com vícios ocultos de leilão/sinistro). Além disso, um comprador leigo confia muito mais em uma avaliação que explica claramente **por que** o preço subiu ou caiu do que em uma "caixa-preta" estatística.

## Decisão

Implementar na v1 um **Motor Determinístico Explicável (`HeuristicPricingEngine`)** baseado na Tabela FIPE oficial, encapsulado atrás de uma interface explícita (`PricingStrategy` via `typing.Protocol`).

O motor recebe os dados estruturados do veículo (FIPE, ano, km, conservação, histórico, status/flags do Laudo Cautelar e UF) e produz:
- **Faixa Justa** (`min_brl`, `ideal_brl`, `max_brl`);
- **Decomposição passo a passo (*waterfall*)** mostrando o impacto exato (em `%` e `R$`) e a justificativa textual de cada fator;
- **Termômetro de Oportunidade** comparando o preço pedido com o valor justo;
- **Alertas de Risco** determinísticos (ex.: preço >22% abaixo do justo, leilão, sinistro, ausência de laudo).

Paralelamente, as avaliações realizadas são registradas de forma **100% anônima** (`anonymous_evaluations`, sem PII), criando a trilha estruturada para calibragem futura e eventual modelo híbrido na v2.

## Alternativas Descartadas

1. **Machine Learning no MVP v1 (XGBoost/LightGBM sobre dados raspados):** descartado por *cold start* de dados confiáveis, risco jurídico/técnico de scraping em massa, baixa explicabilidade nativa para leigos e alto custo de manutenção de pipeline de treino no MVP.
2. **Usar IA Generativa (LLM) para calcular o preço justo:** descartado por falta de determinismo, risco de alucinação matemática e latência incompatível com a meta de resposta instantânea (`< 300 ms`). A IA fica restrita à camada qualitativa (Dossiê).

## Consequências

### Positivas
- **Transparência e credibilidade:** cada real ajustado sobre a FIPE é explicado em português claro no *waterfall*.
- **Determinismo e testabilidade:** mesma entrada sempre produz a mesma saída; permite cobertura quase total por testes unitários.
- **Latência mínima:** cálculo puro em memória leva menos de 1 milissegundo.
- **Evolução desacoplada:** na v2, basta criar `HybridMlPricingEngine` implementando `PricingStrategy` (combinando FIPE + ajuste ML + explicação de features) e injetá-lo no `EvaluationService`, sem alterar o contrato HTTP nem o frontend.

### Trade-offs e Mitigações
- **Limitação em nichos raros (carros antigos colecionáveis ou blindados):** pesos heurísticos podem não capturar nuances extremas de mercado. **Mitigação:** exibir claramente o disclaimer de estimativa orientativa, aplicar limites globais de ajuste (`[-55%, +15%]`) e fornecer links diretos para o usuário conferir anúncios reais do mesmo modelo/ano nos portais.
