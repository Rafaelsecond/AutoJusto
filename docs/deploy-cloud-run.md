# Guia Prático de Deploy no Google Cloud Run + Instalação PWA — AutoJusto

Este guia mostra, passo a passo e sem complicação, como publicar o **AutoJusto** na nuvem usando o **Google Cloud Run** (com HTTPS gratuito e escala automática para zero) e como instalá-lo no celular Android como um aplicativo **PWA** (*Progressive Web App*).

Você pode concluir todo o processo **100% pelo navegador** no Console do Google Cloud — sem precisar instalar o `gcloud` no Windows. Para quem preferir terminal, o final do guia também inclui os comandos prontos para o **Cloud Shell / `gcloud` CLI**.

---

## 1. Arquitetura no Google Cloud Run

Na nuvem, o AutoJusto roda como **2 serviços independentes** no Google Cloud Run, aproveitando o **Free Tier** (camada gratuita mensal), certificado HTTPS automático e *cold start* rápido (~2 a 4 segundos quando o serviço acorda da ociosidade):

```mermaid
flowchart LR
    User["Celular Android (PWA)\nou Navegador"] -->|"HTTPS"| Web["autojusto-web\n(frontend/Dockerfile — prod)\nNginx :8080 | API_BASE_URL"]
    Web -->|"HTTPS /api/v1/*"| Api["autojusto-api\n(backend/Dockerfile)\nFastAPI :8080 | GEMINI_API_KEY"]
    Api -->|"Tabela FIPE"| Fipe["Parallelum v2 /\nBrasilAPI"]
    Api -->|"Dossiê IA"| Gemini["Google Gemini API\n(gemini-3.5-flash-lite)"]
    Api -->|"Cache local"| Sqlite[("SQLite Efêmero\n(ou PostgreSQL opcional)")]
```

| Serviço | Origem no Repositório | Porta | Memória | Variáveis Principais | Papel |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **`autojusto-api`** | `backend/` (`backend/Dockerfile`) | `8080` | `512 MiB` | `APP_ENV=production`, `GEMINI_API_KEY` (secreta), `GEMINI_MODEL`, `CORS_ORIGINS` | API FastAPI, consulta FIPE, motor de precificação (`heuristic-v1`), custos iniciais e Dossiê IA. |
| **`autojusto-web`** | `frontend/` (`frontend/Dockerfile`, estágio `prod`) | `8080` | `256 MiB` | `API_BASE_URL=https://<url-do-autojusto-api>` | Interface React/Vite servida por Nginx leve, injetando a URL da API em *runtime* e pronta para instalação como PWA. |

### Por que a `GEMINI_API_KEY` fica SOMENTE no `autojusto-api`?

- **Segurança da chave:** tudo o que vai para o frontend web (`autojusto-web`) ou para um futuro aplicativo Android (`.apk`) fica no dispositivo do usuário e pode ser inspecionado. Mantendo `GEMINI_API_KEY` **exclusivamente no servidor `autojusto-api`** (de preferência via **Secret Manager**), a chave nunca é exposta no navegador nem no celular.
- **Economia e proteção de cota:** centralizando as chamadas no backend, o AutoJusto aplica *rate limiting* por IP (`10 req/min` no dossiê) e compartilha o cache de 30 dias entre consultas repetidas do mesmo modelo/ano.

### Sobre o SQLite efêmero no Cloud Run (e evolução opcional para PostgreSQL)

Containers no Cloud Run usam disco **efêmero** (em memória): quando o container fica ocioso e é desligado (`min-instances: 0`), o arquivo SQLite local é descartado e **recriado automaticamente** na próxima subida, reaquecendo o cache da FIPE e dos dossiês sob demanda.

- **Para uso pessoal, demonstrações e MVP:** funciona perfeitamente com **custo zero** e manutenção zero.
- **Para persistir caches e telemetria anônima entre reinicializações no futuro:** basta criar um banco **PostgreSQL gratuito** (por exemplo no **Neon** ou **Supabase**) e adicionar a variável `DATABASE_URL=postgresql+psycopg://usuario:senha@host:5432/avaliador` no serviço `autojusto-api` (instalando o extra `[postgres]` no build do backend).

---

## 2. Passo a Passo pelo Console Web do Google Cloud (Sem instalar `gcloud`)

### Pré-requisitos

1. Uma conta no [Google Cloud Console](https://console.cloud.google.com/) com um **Projeto** criado (ex.: `autojusto-prod`).
2. Uma conta de **Faturamento (Billing)** vinculada ao projeto — o Google Cloud exige cartão cadastrado para habilitar o Cloud Run, mesmo que você fique 100% dentro da faixa gratuita. *(Na Seção 4 ensinamos a criar um Alerta de Orçamento de R$ 5 / US$ 1 para total tranquilidade.)*
3. Ative as APIs necessárias em **APIs e serviços → Biblioteca**:
   - **Cloud Run Admin API**
   - **Cloud Build API**
   - *(Recomendado para guardar a chave Gemini com segurança)* **Secret Manager API**
4. Tenha em mãos sua chave da API do Google Gemini (`GEMINI_API_KEY`), obtida no [Google AI Studio](https://aistudio.google.com/). *(Se não quiser usar IA agora, o app também sobe e funciona 100% em degradação graciosa.)*

> **Qual região escolher?**
> - **`us-central1` (Iowa, EUA):** elegível ao **Tier 1 gratuito** do Cloud Run (maior franquia mensal gratuita e menor custo caso algum dia ultrapasse o Free Tier). Excelente padrão para manter custo zero.
> - **`southamerica-east1` (São Paulo, Brasil):** menor latência para usuários no Brasil (fica no Tier 2 de preços).  
> Use a **mesma região** para `autojusto-api` e `autojusto-web` para evitar latência desnecessária.

---

### Passo 1 — Subir o Backend (`autojusto-api`)

1. No menu lateral do Google Cloud Console, acesse **Cloud Run** e clique em **Implantar contêiner → Serviço**.
2. Escolha **Implantar continuamente novas revisões a partir de um repositório de origem** e clique em **Configurar com o Cloud Build**.
3. Conecte sua conta do GitHub e selecione o repositório **`Rafaelsecond/AutoJusto`** (branch `main`).
4. Em **Configuração de build**:
   - Tipo de build: **Dockerfile**
   - Local do Dockerfile: `backend/Dockerfile` *(ou diretório de contexto `backend` com Dockerfile `Dockerfile`)*
5. Preencha os dados do serviço:
   - **Nome do serviço:** `autojusto-api`
   - **Região:** `us-central1` *(Tier 1 gratuito)* ou `southamerica-east1` *(São Paulo)*
   - **Autenticação:** marque **Permitir invocações não autenticadas**
6. Expanda **Contêiner(es), volumes, rede, segurança**:
   - **Porta do contêiner:** `8080`
   - **Capacidade → Memória:** `512 MiB` (CPU padrão `1`)
   - **Escalonamento automático:**
     - Número **mínimo** de instâncias: `0`
     - Número **máximo** de instâncias: `2`
7. Na aba **Variáveis e segredos**, adicione:

| Variável | Valor | Observação |
| :--- | :--- | :--- |
| `APP_ENV` | `production` | Ativa comportamento de produção no FastAPI. |
| `GEMINI_API_KEY` | *(sua chave do AI Studio)* | **Recomendado:** clique em *Referenciar um segredo* (Secret Manager) e exponha como variável de ambiente `GEMINI_API_KEY`. Como alternativa rápida, informe como variável de ambiente comum. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Modelo padrão leve e rápido configurado no projeto. |
| `CORS_ORIGINS` | `http://localhost:5173,https://localhost,capacitor://localhost,http://localhost` | Valor inicial; no **Passo 3** vamos acrescentar aqui a URL HTTPS do `autojusto-web`. |

8. Clique em **Criar**. Aguarde o Cloud Build montar a imagem e publicar o serviço (cerca de 2 a 4 minutos na primeira vez).
9. Ao concluir, **copie a URL HTTPS gerada** no topo da tela do serviço — ela terá o formato:
   ```text
   https://autojusto-api-XXXXXXXXXX-uc.a.run.app
   ```

---

### Passo 2 — Subir o Frontend (`autojusto-web`)

1. Volte para **Cloud Run** e clique novamente em **Implantar contêiner → Serviço**.
2. Selecione **Implantar continuamente novas revisões a partir de um repositório de origem** → **Configurar com o Cloud Build**.
3. Selecione o mesmo repositório **`Rafaelsecond/AutoJusto`** (branch `main`).
4. Em **Configuração de build**:
   - Tipo de build: **Dockerfile**
   - Local do Dockerfile: `frontend/Dockerfile` *(o estágio final `prod` do Dockerfile é construído automaticamente por padrão)*
5. Preencha os dados do serviço:
   - **Nome do serviço:** `autojusto-web`
   - **Região:** a **mesma** escolhida no Passo 1 (`us-central1` ou `southamerica-east1`)
   - **Autenticação:** marque **Permitir invocações não autenticadas**
6. Expanda **Contêiner(es), volumes, rede, segurança**:
   - **Porta do contêiner:** `8080`
   - **Capacidade → Memória:** `256 MiB`
   - **Escalonamento automático:**
     - Número **mínimo** de instâncias: `0`
     - Número **máximo** de instâncias: `2`
7. Na aba **Variáveis e segredos**, adicione a variável em *runtime*:

| Variável | Valor |
| :--- | :--- |
| `API_BASE_URL` | `https://<url-gerada-no-passo-1>` *(exatamente a URL do `autojusto-api`, **sem barra `/` no final**)* |

8. Clique em **Criar** e aguarde o build concluir.
9. **Copie a URL HTTPS gerada** para o frontend — algo como:
   ```text
   https://autojusto-web-XXXXXXXXXX-uc.a.run.app
   ```

---

### Passo 3 — Fechar o CORS no `autojusto-api`

Agora que o endereço HTTPS do `autojusto-web` existe, precisamos autorizá-lo no backend para que o navegador permita as chamadas entre os dois domínios:

1. No Cloud Run, abra o serviço **`autojusto-api`**.
2. Clique em **Editar e implantar nova revisão**.
3. Na aba **Variáveis e segredos**, atualize **`CORS_ORIGINS`** incluindo a URL do Passo 2 no início da lista (sem barra `/` no final e sem espaços):
   ```text
   https://<url-gerada-no-passo-2>,http://localhost:5173,https://localhost,capacitor://localhost,http://localhost
   ```
   > **Por que manter `https://localhost,capacitor://localhost,http://localhost`?**  
   > Essas origens já deixam a API pronta para o aplicativo Android empacotado com Capacitor (`.apk`) da próxima etapa, sem precisar reconfigurar o servidor depois.
4. Clique em **Implantar** e aguarde a nova revisão ficar verde.

---

### Passo 4 — Validar no Ar e Instalar como PWA no Android

#### 4.1 Testar a API
Abra no navegador:
```text
https://<url-gerada-no-passo-1>/api/v1/health
```
A resposta esperada deve conter:
```json
{
  "status": "ok",
  "version": "1.0.0",
  "database": "ok",
  "ai_enabled": true
}
```
*(Se você deixou `GEMINI_API_KEY` vazia de propósito, `"ai_enabled"` aparecerá como `false` e o resto do app continuará funcionando normalmente.)*

#### 4.2 Testar o Web App
1. Acesse `https://<url-gerada-no-passo-2>` no navegador.
2. Selecione uma marca, modelo e ano na Tabela FIPE, preencha quilometragem e UF e faça uma avaliação completa.
3. Confirme que o Termômetro, a Faixa Justa, a decomposição (*waterfall*), os custos iniciais e o Dossiê IA carregam sem erros.

#### 4.3 Instalar o AutoJusto como PWA no Android
1. Abra `https://<url-gerada-no-passo-2>` no **Google Chrome** do seu celular Android.
2. Toque no botão **"Instalar app"** exibido pela interface — ou abra o menu **`⋮`** (canto superior direito do Chrome) e toque em **"Instalar aplicativo"** *(em algumas versões aparece como "Adicionar à tela inicial")*.
3. Toque em **Instalar** na janela de confirmação.
4. Pronto! O ícone do **AutoJusto** aparecerá junto aos seus aplicativos e abrirá em tela cheia, sem barra do navegador, pronto para usar em visitas presenciais e feirões de carros.

---

## 3. Alternativa Rápida via Cloud Shell / `gcloud` CLI

Se preferir fazer o deploy por linha de comando, você pode clicar no ícone **`>_` (Ativar o Cloud Shell)** no canto superior direito do Google Cloud Console — ele já vem com `git` e `gcloud` prontos no navegador, sem instalar nada no Windows.

Clone o repositório (ou navegue até ele) e defina suas variáveis iniciais:

```bash
git clone https://github.com/Rafaelsecond/AutoJusto.git
cd AutoJusto

export REGION="us-central1" # ou "southamerica-east1" (São Paulo)
export GEMINI_KEY="COLE_SUA_GEMINI_API_KEY_AQUI"
```

### 1. Deploy do `autojusto-api`

*(Usamos o delimitador `^@^` em `--set-env-vars` porque `CORS_ORIGINS` contém vírgulas internas.)*

```bash
gcloud run deploy autojusto-api \
  --source ./backend \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --memory 512Mi \
  --min-instances 0 \
  --max-instances 2 \
  --set-env-vars "^@^APP_ENV=production@GEMINI_MODEL=gemini-3.5-flash-lite@GEMINI_API_KEY=${GEMINI_KEY}@CORS_ORIGINS=http://localhost:5173,https://localhost,capacitor://localhost,http://localhost"
```

Capture a URL da API gerada:

```bash
export API_URL=$(gcloud run services describe autojusto-api --region "$REGION" --format="value(status.url)")
echo "API_URL=$API_URL"
```

### 2. Deploy do `autojusto-web`

```bash
gcloud run deploy autojusto-web \
  --source ./frontend \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --port 8080 \
  --memory 256Mi \
  --min-instances 0 \
  --max-instances 2 \
  --set-env-vars "API_BASE_URL=${API_URL}"
```

Capture a URL do Web App e atualize o `CORS_ORIGINS` no `autojusto-api`:

```bash
export WEB_URL=$(gcloud run services describe autojusto-web --region "$REGION" --format="value(status.url)")
echo "WEB_URL=$WEB_URL"

gcloud run services update autojusto-api \
  --region "$REGION" \
  --update-env-vars "^@^CORS_ORIGINS=${WEB_URL},http://localhost:5173,https://localhost,capacitor://localhost,http://localhost"
```

> **Dica de segurança (Secret Manager no CLI):** em vez de passar `GEMINI_API_KEY` em texto plano em `--set-env-vars`, você pode criar um segredo no Secret Manager (`gcloud secrets create GEMINI_API_KEY`) e referenciá-lo com `--set-secrets="GEMINI_API_KEY=GEMINI_API_KEY:latest"`.

---

## 4. Controle de Custos (Tranquilidade Total no Free Tier)

O Cloud Run possui uma franquia mensal gratuita generosa (milhões de requisições e centenas de milhares de GB-segundos/vCPU-segundos por mês). Mesmo assim, duas configurações simples blindam você contra qualquer surpresa na fatura:

1. **Mantenha o teto de instâncias:** nos dois serviços (`autojusto-api` e `autojusto-web`), deixe sempre **`min-instances: 0`** (custo zero quando ninguém usa) e **`max-instances: 2`** (impede escalonamento descontrolado em caso de picos ou bots).
2. **Crie um Alerta de Orçamento (*Budget Alert*):**
   - No Google Cloud Console, abra **Faturamento → Orçamentos e alertas → Criar orçamento**.
   - Selecione o projeto do AutoJusto e defina um valor simbólico, como **R$ 5,00** (ou **US$ 1,00**).
   - Mantenha os gatilhos de e-mail em **50%**, **90%** e **100%** do orçamento.
   - Assim você recebe um aviso por e-mail muito antes de qualquer cobrança relevante acontecer.
3. **Verifique também o limite da Gemini API:** no Google AI Studio / Google Cloud, acompanhe a cota da sua `GEMINI_API_KEY`. O cache de 30 dias + limite de `10 req/min` por IP no `autojusto-api` já reduzem drasticamente o consumo de tokens.

---

## 5. Glossário Rápido desta Etapa

| Termo | Explicação em português simples |
| :--- | :--- |
| **Google Cloud Run** | Serviço *serverless* do Google que executa containers Docker sob demanda, com HTTPS pronto e cobrança apenas pelo tempo em que há requisições ativas. |
| **Free Tier / Tier 1** | Camada gratuita mensal do Google Cloud. Regiões **Tier 1** (como `us-central1`) têm a maior elegibilidade à franquia gratuita e tarifas menores que regiões Tier 2. |
| ***Cold Start*** | Pequena pausa (~2 a 4 segundos) na primeira requisição quando o serviço estava "dormindo" em `min-instances: 0` e precisa ligar o container novamente. |
| **Secret Manager** | Cofre gerenciado do Google Cloud para guardar segredos (como `GEMINI_API_KEY`) de forma criptografada, sem expô-los em texto comum na configuração do serviço. |
| **Variável em *Runtime* vs. *Build Time*** | Variáveis de *build time* (ex.: `VITE_*`) ficam gravadas no código quando a imagem é construída; variáveis em *runtime* (como `API_BASE_URL` no `autojusto-web`) podem ser trocadas no Cloud Run sem precisar reconstruir o container. |
| **Armazenamento Efêmero** | Disco temporário do container que zera quando ele é desligado ou substituído — adequado para caches descartáveis (FIPE/IA), enquanto dados definitivos de longo prazo vão para um banco externo como PostgreSQL. |
| **PWA (*Progressive Web App*)** | Site moderno que pode ser instalado direto do navegador no celular Android/iOS, ganhando ícone na tela inicial e abertura em tela cheia como um app nativo. |
