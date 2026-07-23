# Dashboard de Frete (Fortaleza → Brasil)

Ferramenta interna para comparar, a partir de Fortaleza (CE), o preço de frete
de um produto cadastrado para os demais 26 estados + DF, usando as
transportadoras parceiras da Melhor Envio. Ver [spec-dashboard-frete.md](spec-dashboard-frete.md)
para a especificação completa.

## Stack técnica

- **Frontend:** React + TypeScript, via Vite. Sem framework CSS — estilos em
  CSS puro usando design tokens (variáveis CSS) para as cores de marca.
- **Backend:** Cloudflare Pages Functions (TypeScript), em `functions/`. Toda
  chamada à Melhor Envio e toda checagem de senha acontece só aqui, nunca no
  browser.
- **Armazenamento:** Cloudflare KV (um namespace, `DASHBOARD_KV`) guarda os
  produtos cadastrados, o cache de cotações de frete e os contadores de
  rate-limit de login. Não há banco de dados separado — não é necessário para
  o volume de uso desta ferramenta.
- **Sessão:** cookie HttpOnly assinado (HMAC-SHA256), sem tabela de sessões —
  a chave de assinatura é derivada do próprio `DASHBOARD_PASSWORD_HASH`, então
  nenhuma variável de ambiente extra é necessária além das exigidas pelo spec.

## Estrutura do projeto

```
functions/              Pages Functions (backend)
  _middleware.ts         Protege todas as rotas /api/* exceto login/logout
  api/auth/               login, logout, me
  api/products/           CRUD de produtos
  api/freight/            Cálculo/consulta de frete por produto
  lib/                     Auth, integração Melhor Envio, KV, validação, listas de estados/transportadoras
shared/types.ts          Tipos compartilhados entre frontend e backend
src/                     Frontend (React)
  pages/                   LoginPage, ProductsPage, FreightPage
  components/              Logo, Alert, ProductForm, FreightTable
  api/client.ts            Cliente HTTP para as Functions
public/                  Assets estáticos — é aqui que vai o arquivo da logo
scripts/hash-password.mjs Utilitário para gerar o hash da senha
```

## Rodando localmente

Pré-requisitos: Node.js 20+ e npm.

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar variáveis de ambiente locais

Copie `.env.example` para **`.dev.vars`** (esse é o nome de arquivo que o
Wrangler carrega automaticamente em desenvolvimento local — `.env.example`
é só o template documentado, o arquivo real usado pelo Wrangler tem esse
nome específico):

```bash
cp .env.example .dev.vars
```

Edite `.dev.vars` e preencha pelo menos:

- `MELHOR_ENVIO_TOKEN`: gere em Melhor Envio → Gerenciar → Tokens → Novo
  Token (escopo de cotação de frete). Use um token de **sandbox** para testar
  sem gastar cota real (`MELHOR_ENVIO_ENV=sandbox`).
- `DASHBOARD_PASSWORD_HASH`: gere com o script incluído:

  ```bash
  npm run hash-password -- "sua-senha-aqui"
  ```

  Copie o hash impresso para `DASHBOARD_PASSWORD_HASH` em `.dev.vars`.

`.dev.vars` nunca é commitado (está no `.gitignore`).

### 3. Rodar em desenvolvimento

Duas opções, dependendo do que você quer fazer:

**Opção A — build + servidor completo (API + frontend, sem hot reload de UI):**

```bash
npm run pages:dev
```

Isso builda o frontend e sobe tudo (frontend + Functions + KV simulado) em
`http://127.0.0.1:8788`. Use essa opção para testar o fluxo completo,
incluindo as chamadas reais às Pages Functions.

**Opção B — hot reload de UI + API real (recomendado durante o desenvolvimento):**

Em um terminal, suba a API:

```bash
npm run pages:dev
```

Em outro terminal, suba o frontend com hot reload:

```bash
npm run dev
```

Acesse `http://localhost:5173` — as chamadas para `/api/*` são
automaticamente redirecionadas para o servidor da Opção A rodando em
`:8788` (ver proxy em [vite.config.ts](vite.config.ts)).

### 4. Primeiro acesso

Abra a aplicação e faça login com a senha que você definiu no passo 2. Depois
vá para a aba **Produtos**, cadastre um produto, e então vá para
**Comparador de Frete** para selecioná-lo e ver a tabela de cotações.

## Onde colocar a logo

A logo é **horizontal** e o componente que a exibe (`src/components/Logo.tsx`)
é responsivo a qualquer proporção — ele nunca distorce a imagem (usa
`object-fit: contain`, altura fixa e largura livre).

**Coloque o arquivo em `public/logo.<extensão>`, ou seja, na pasta `public/`
na raiz do repositório, com o nome exato `logo`.**

Formatos aceitos, em ordem de preferência (o componente tenta cada um
automaticamente até achar um que exista):

1. `public/logo.svg`
2. `public/logo.png`
3. `public/logo.webp`
4. `public/logo.jpg` / `public/logo.jpeg`

Hoje existe um **placeholder** em `public/logo.svg` (uma caixa cinza com o
texto "SUBSTITUA ESTA LOGO") só para o header não ficar quebrado antes de
você enviar o arquivo definitivo. Basta substituir esse arquivo (ou apagar o
`.svg` e colocar um `.png`/`.webp`/`.jpg` no lugar) — nenhum código precisa
mudar.

Há também um placeholder de favicon em `public/favicon.svg`; troque se quiser
um ícone de aba personalizado.

## Deploy no Cloudflare Pages

O jeito recomendado é conectar o repositório GitHub diretamente no painel do
Cloudflare (fluxo padrão de CI/CD, sem precisar rodar `wrangler` na sua
máquina):

1. Suba este repositório para o GitHub (se ainda não estiver lá).
2. No painel do Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**,
   selecione o repositório.
3. Configuração de build:
   - **Framework preset:** Vite (ou "None")
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - Deixe o diretório raiz do projeto como `/` (a menos que você tenha
     movido os arquivos).
   - O Cloudflare detecta a pasta `functions/` automaticamente e publica as
     Pages Functions — não precisa configurar nada extra para isso.
4. **Antes do primeiro deploy útil**, configure (Settings → Environment variables
   e Settings → Functions → KV namespace bindings do projeto):

   **KV Namespace:**
   - Crie um namespace em Workers & Pages → KV (ou `wrangler kv namespace create DASHBOARD_KV`).
   - Em Settings → Functions → KV namespace bindings, adicione um binding com
     variável de nome exato `DASHBOARD_KV` apontando para esse namespace, para
     os ambientes de Produção e Preview.

   **Variáveis de ambiente / secrets** (Settings → Environment variables):
   veja a lista completa na seção abaixo. Marque `MELHOR_ENVIO_TOKEN` e
   `DASHBOARD_PASSWORD_HASH` como **Secret** (não texto plano).

5. Faça o deploy (push para a branch conectada, ou "Retry deployment" no
   painel). A partir daí, todo push na branch principal gera um novo deploy
   automaticamente.

### Alternativa: deploy via CLI (`wrangler`)

Se preferir não usar a integração automática com o GitHub:

```bash
npm run build
npx wrangler pages deploy dist --project-name=dashboard-frete
```

Os bindings (KV) e as variáveis de ambiente/secrets ainda precisam ser
configurados no painel do Cloudflare (ou via `wrangler pages secret put`),
já que não são lidos do `wrangler.toml` neste fluxo.

## Variáveis de ambiente necessárias no Cloudflare Pages

Configure estas em **Settings → Environment variables** do projeto Pages
(separadamente para Produção e Preview, se usar Preview deployments):

| Variável | Obrigatória | Tipo | Descrição |
|---|---|---|---|
| `MELHOR_ENVIO_TOKEN` | **Sim** | Secret | Token de acesso da Melhor Envio (escopo de cotação de frete). |
| `DASHBOARD_PASSWORD_HASH` | **Sim** | Secret | Hash SHA-256 (hex) da senha de acesso ao dashboard. Gere com `npm run hash-password -- "senha"`. |
| `ORIGIN_CEP` | Não (padrão `60025-100`) | Texto | CEP de origem em Fortaleza-CE (precisa ser um CEP real — ver nota abaixo). |
| `MELHOR_ENVIO_ENV` | Não (padrão `sandbox`) | Texto | `sandbox` ou `production`. |
| `MELHOR_ENVIO_USER_AGENT` | Não | Texto | User-Agent enviado à Melhor Envio (a API exige um identificador de aplicação + contato). Recomendado personalizar com seu e-mail. |
| `FREIGHT_CACHE_TTL_SECONDS` | Não (padrão `3600`) | Texto | Tempo de cache das cotações de frete por produto, em segundos. |
| `SESSION_TTL_SECONDS` | Não (padrão `28800` = 8h) | Texto | Duração da sessão autenticada. |
| `LOGIN_MAX_ATTEMPTS` | Não (padrão `5`) | Texto | Tentativas de login antes do bloqueio temporário. |
| `LOGIN_LOCKOUT_SECONDS` | Não (padrão `900` = 15min) | Texto | Duração do bloqueio após exceder `LOGIN_MAX_ATTEMPTS`. |

Além disso, é necessário o **binding de KV** `DASHBOARD_KV` (não é uma
variável de ambiente comum — é um binding, configurado em Settings →
Functions → KV namespace bindings).

Nenhum desses segredos existe no código-fonte; tudo é lido de `env.*` dentro
das Pages Functions, e o `.env.example` documenta os nomes sem valores reais.

## Decisões de implementação (por que este spec, feito assim)

- **CEPs de origem e de destino por estado:** lista centralizada em
  [functions/lib/states.ts](functions/lib/states.ts), com um CEP real
  (verificado via ViaCEP) do bairro central de cada capital — e não um "-000"
  genérico. Isso importa: o sandbox da Melhor Envio aceita CEP inventado, mas
  a API de **produção** valida contra a base real dos Correios e rejeita CEP
  inexistente com um erro sistêmico (foi exatamente o bug relatado — ver
  histórico do projeto). Se precisar trocar algum, confirme antes que
  `https://viacep.com.br/ws/<cep>/json/` não retorna `{"erro":true}`.
- **Lista de transportadoras parceiras:** centralizada em
  [functions/lib/carriers.ts](functions/lib/carriers.ts). Casamento do nome
  retornado pela API é feito por normalização + `includes` (tolera variações
  de grafia). Se uma transportadora tiver múltiplos serviços (ex.: Correios
  PAC e SEDEX), a tabela mostra o **menor preço** entre eles para aquela
  transportadora.
- **Cache de frete:** por produto, em KV, com TTL configurável (padrão 1h).
  Editar/excluir um produto invalida o cache automaticamente. Há um botão
  "Atualizar cotações" na UI para forçar nova consulta antes do TTL expirar.
  Respostas classificadas como erro sistêmico (ver abaixo) **não são
  cacheadas** — não faz sentido guardar por 1h um resultado que é
  provavelmente um problema de configuração a ser corrigido.
- **Erro sistêmico vs. rota genuinamente sem cotação:** a primeira rota é
  consultada isoladamente; qualquer erro nessa primeira chamada (token
  inválido, CEP de origem rejeitado, dados do produto inválidos, falha de
  rede) faz a aplicação abortar e retornar um erro claro imediatamente, em vez
  de repetir a mesma falha 26 vezes. Se a maioria das rotas restantes falhar
  do mesmo jeito, a resposta traz um `systemicError` distinto (exibido como
  alerta vermelho de erro) em vez do aviso genérico de indisponibilidade
  parcial — e a tabela marca a linha inteira com o motivo da falha, em vez de
  preencher 8 células com "indisponível" sem explicação.
- **Sessão:** cookie HttpOnly + Secure + SameSite=Lax, assinado com
  HMAC-SHA256 derivado do `DASHBOARD_PASSWORD_HASH` (evita precisar de uma
  variável de ambiente extra só para isso). Expira em 8h por padrão
  (`SESSION_TTL_SECONDS`).
- **Rate limiting de login:** contador por IP em KV, com TTL — bloqueia após
  `LOGIN_MAX_ATTEMPTS` tentativas por `LOGIN_LOCKOUT_SECONDS`.

### Nota sobre a seção 12 do spec (quantidade de estados)

A seção 4.2/4.3 do spec pede a tabela cobrindo "todos os 27 estados + DF,
exceto o Ceará" — como Ceará é um dos 26 estados, isso resulta em **26
linhas** (26 estados − 1 de origem + DF = 26 destinos). Já a seção 12 (critério
de aceite) menciona "27 no total", o que parece uma inconsistência do
próprio documento (27 é o total de unidades federativas do Brasil *incluindo*
o Ceará). Esta implementação segue a regra funcional explícita da seção
4.2/4.3 e exclui o Ceará, resultando em 26 linhas. Se a intenção era outra,
basta avisar.

## Limitações conhecidas

- Os produtos são armazenados como uma lista única em uma chave do KV — mais
  que suficiente para um catálogo interno de uso único/poucos admins, mas não
  foi desenhado para alta concorrência de escrita simultânea.
- Sem geração/compra de etiquetas, múltiplos usuários ou frete internacional —
  fora de escopo por definição do spec (seção 3).
