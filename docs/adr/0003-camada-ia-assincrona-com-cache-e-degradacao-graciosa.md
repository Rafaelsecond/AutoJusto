# ADR 0003 — Camada de IA Assíncrona com Cache de 30 Dias e Degradação Graciosa

- **Status:** Aceito
- **Data:** 2026-12-26
- **Decisores:** Arquiteto de Software & Fundação (Equipe Um)

## Contexto

Além do cálculo numérico sobre a Tabela FIPE, compradores de carros usados valorizam muito contexto qualitativo específico do modelo e ano: histórico no mercado, prós e contras reais, problemas crônicos conhecidos para verificar na vistoria presencial e dicas práticas de negociação.

Contudo, chamadas a modelos de linguagem (LLMs) têm características diferentes de uma consulta de cálculo:
- Latência maior (tipicamente 2 a 8 segundos);
- Custo variável por token / limites de cota;
- Dependência de chave de API externa (`GEMINI_API_KEY`), que pode não estar configurada em ambientes locais de teste ou pode sofrer indisponibilidade temporária.

## Decisão

Isolar a geração do **Dossiê Inteligente** em uma segunda velocidade arquitetural com quatro garantias:

1. **Endpoint independente (`POST /api/v1/dossier`):** o frontend exibe imediatamente o resultado completo da avaliação (`POST /api/v1/evaluations`) e dispara o dossiê em paralelo com carregamento progressivo (*skeleton*).
2. **Cache persistente de 30 dias (`ai_dossier_cache`):** indexado por `(fipe_code, model_year, fuel, prompt_version)`. Como as características qualitativas e problemas crônicos de um modelo/ano não mudam diariamente, o cache elimina chamadas redundantes e torna consultas populares instantâneas.
3. **Entrada estritamente estruturada e saída JSON validada:** o prompt enviado via SDK `google-genai` recebe apenas campos estruturados provenientes da FIPE (nunca texto livre colado pelo usuário), eliminando o vetor de *prompt injection*, e exige resposta em JSON validada por Pydantic v2.
4. **Degradação graciosa obrigatória:** se `GEMINI_API_KEY` não estiver definida no `.env`, ou se a chamada falhar por timeout/cota, o endpoint retorna `200 OK` com `status: "unavailable"` e mensagem amigável — mantendo 100% da aplicação principal funcional.

## Alternativas Descartadas

1. **Chamar a IA dentro do mesmo endpoint `POST /api/v1/evaluations`:** descartado porque atrasaria a entrega do preço justo e do termômetro em vários segundos, degradando severamente a experiência *mobile-first*.
2. **Chamar a Gemini API diretamente do frontend:** descartado por motivo crítico de segurança — exporia a `GEMINI_API_KEY` no navegador do usuário e impediria cache compartilhado e rate limiting real.
3. **Manter base editorial estática escrita à mão para todos os modelos do Brasil:** descartado pela inviabilidade de cobrir milhares de combinações de marca/modelo/ano no MVP.

## Consequências

### Positivas
- Experiência percebida muito rápida: avaliação numérica aparece imediatamente enquanto o dossiê carrega de forma fluida.
- Custo controlado de tokens graças ao cache de 30 dias por modelo/ano + rate limit específico (`10 req/min` por IP).
- Facilidade de desenvolvimento, demonstração e CI: qualquer pessoa ou teste automatizado consegue rodar o projeto completo sem precisar de chave paga da Gemini API.
- Proteção forte contra *prompt injection* e respostas quebradas (validação Pydantic do JSON retornado pela IA).

### Trade-offs e Mitigações
- **Risco de imprecisão factual típica de LLMs (alucinação de defeitos crônicos):** mitigado com prompt focado em pontos amplamente reconhecidos, temperatura baixa, `prompt_version` para evolução controlada e disclaimer visível na interface orientando confirmação com mecânico e laudo cautelar.
- **Possível desatualização dentro da janela de 30 dias:** aceitável para dados qualitativos de carros usados; em caso de ajuste no formato ou qualidade do prompt, basta incrementar `prompt_version` (ex.: `v1` → `v2`) para renovar o cache automaticamente.
