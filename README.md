<p align="center"><img src="apps/web/public/brand/logotipo.svg" alt="ArcanaKin" width="360"></p>

# ArcanaKin

> Organize os encontros de **Magic: The Gathering — Commander** do seu grupo: quem pode jogar, quando, onde, quem ganhou e com qual deck.

[![CI](https://github.com/fernandolobao/boramarcar/actions/workflows/ci.yml/badge.svg)](https://github.com/fernandolobao/boramarcar/actions/workflows/ci.yml)

O ArcanaKin (antes chamado Bora Marcar) nasceu para acabar com a enquete no grupo do WhatsApp. O nome junta _arcana_, os segredos da magia, e _kin_, a sua gente: é a casa da sua família de Magic. Cada jogador marca os dias, horários e locais em que pode jogar; o app encontra as janelas em que uma mesa de 4 fecha, transforma a janela em um encontro, registra as partidas e mantém um ranking. Os jogadores também cadastram seus decks (importando do Archidekt, do Moxfield ou colando a lista), marcam quais cartas são proxies e recebem uma análise do deck.

Há a aplicação web (Next.js na Vercel) e o app Android/iOS (Expo), em testes, que reaproveita a mesma API e as mesmas regras de domínio — veja o [roadmap](docs/ROADMAP.md).

## Funcionalidades

| Funcionalidade                                                                                                                             | Status                        |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| Login com Google                                                                                                                           | ✅                            |
| Grupos com **link e QR Code de convite** e locais de jogo                                                                                  | ✅                            |
| Disponibilidade por dia/horário/local e **sugestão automática de horários** para a mesa                                                    | ✅                            |
| Disponibilidade **semanal recorrente** (com datas puladas) e **grade da semana** editável pelo teclado                                     | ✅                            |
| Gestão de membros: admins, remover, sair, transferir posse                                                                                 | ✅                            |
| Encontros com confirmação de presença, edição, cancelamento e finalização                                                                  | ✅                            |
| Compartilhar encontro no **WhatsApp** e adicionar à agenda (`.ics`)                                                                        | ✅                            |
| Fuso horário por usuário (detectado no navegador) e escolha de idioma                                                                      | ✅                            |
| Registro de partidas (vencedor, empate, deck usado)                                                                                        | ✅                            |
| Ranking de vitórias, derrotas, empates e pontos                                                                                            | ✅                            |
| Importação de decks: Archidekt, Moxfield (experimental) e lista em texto                                                                   | ✅                            |
| Dados de cartas via Scryfall com cache local                                                                                               | ✅                            |
| Marcação de **proxies** por carta                                                                                                          | ✅                            |
| Marcação de **foil** por carta (com brilho na grade e `*F*` na exportação)                                                                 | ✅                            |
| **Painel** com próximo encontro, seus números, forma recente, pódio, atividade do grupo e comandantes em alta                              | ✅                            |
| Nomes de jogadores levam ao perfil; nomes de cartas abrem a carta                                                                          | ✅                            |
| Análise do deck: nota, curva de mana, cores, funções (ramp/compra/remoção/wipes), validação de Commander e sugestões com busca no Scryfall | ✅ (heurística inicial)       |
| Interface em pt-BR com i18n pronto (en incluído)                                                                                           | ✅                            |
| Mostrar o deck de cada jogador nas partidas do evento                                                                                      | ✅ (registro opcional)        |
| Disponibilidade recorrente, notificações, temporadas, substituições de cartas, apps mobile…                                                | 🗺️ [roadmap](docs/ROADMAP.md) |

## Stack

| Camada    | Escolha                                                           | Por quê                                                                                         |
| --------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Linguagem | TypeScript (strict) em tudo                                       | Tipos de ponta a ponta, do banco à UI                                                           |
| Monorepo  | pnpm workspaces + Turborepo                                       | `packages/core` será compartilhado com o app mobile                                             |
| Web       | Next.js 16 (App Router, React 19, Server Components)              | Deploy nativo na Vercel; API REST em route handlers                                             |
| Banco     | **Neon Postgres** (serverless)                                    | Plano gratuito, integração nativa no Vercel Marketplace, branches de banco por PR               |
| ORM       | Drizzle ORM + drizzle-kit                                         | Leve, tipado, migrations em SQL versionadas                                                     |
| Auth      | Better Auth (Google OAuth)                                        | Sessões no próprio banco; tem plugin para Expo (mobile)                                         |
| i18n      | next-intl                                                         | pt-BR padrão, inglês incluído                                                                   |
| Estilo    | Tailwind CSS v4                                                   |                                                                                                 |
| Ícones    | Lucide (`lucide-react`)                                           | ~1.600 ícones consistentes (traço 2px), MIT, importados um a um (tree-shaking)                  |
| Validação | Zod 4                                                             | Entrada da API e respostas de APIs externas                                                     |
| Testes    | Vitest, PGlite (Postgres em memória), Testing Library, Playwright | Testes de integração com Postgres real sem Docker                                               |
| CI        | GitHub Actions                                                    | Lint, formatação, tipos, testes, cobertura, migrations, build e E2E em cada PR (só o que mudou) |

## Estrutura

```
boramarcar/
├── apps/
│   ├── mobile/               # app Android/iOS (Expo + Expo Router), usa a API v1
│   └── web/                  # Next.js: páginas, API REST (/api/v1), auth, i18n
│       ├── messages/         # traduções (pt-BR.json, en.json)
│       ├── e2e/              # testes Playwright
│       └── src/
│           ├── app/          # rotas (App Router) e route handlers da API
│           ├── components/   # componentes React
│           ├── i18n/         # configuração do next-intl
│           ├── lib/          # código de cliente (fetch da API, auth client)
│           └── server/       # auth, db, sessão, helpers HTTP (somente servidor)
├── packages/
│   ├── api-client/           # cliente tipado da API v1 (Zod), usado pelo app mobile
│   ├── tokens/               # design tokens da marca (paleta, escalas, cores por tema,
│   │                         # logotipo); gera o CSS do site e alimenta o app
│   ├── core/                 # regras de domínio puras (sem banco): disponibilidade,
│   │                         # ranking, importadores de deck, Scryfall, análise de deck
│   └── db/                   # schema Drizzle, migrations e serviços de dados
│       └── drizzle/          # migrations SQL geradas
├── docs/                     # ROADMAP.md, ARCHITECTURE.md
└── .github/                  # workflows de CI, dependabot, templates
```

Detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Rodando localmente

Pré-requisitos: **Node 22+**, **pnpm 10** (`corepack enable`) e um Postgres (Docker ou um branch de desenvolvimento no Neon).

```bash
git clone https://github.com/fernandolobao/boramarcar.git
cd boramarcar
pnpm install

# 1. Banco local (ou use a URL de um branch "dev" do Neon)
docker compose up -d

# 2. Variáveis de ambiente
cp apps/web/.env.example apps/web/.env.local
#   preencha GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET e gere o segredo:
#   openssl rand -base64 32

# 3. Migrations
DATABASE_URL=postgres://boramarcar:boramarcar@localhost:5432/boramarcar pnpm db:migrate

# 4. App em http://localhost:3000
pnpm dev
```

### Variáveis de ambiente

| Variável                                    | Descrição                                                                                                                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                              | URL do Postgres. Na Vercel, use a URL **pooled** do Neon (`...-pooler...`).                                                                                                 |
| `BETTER_AUTH_SECRET`                        | Segredo aleatório com 32+ caracteres (`openssl rand -base64 32`).                                                                                                           |
| `BETTER_AUTH_URL`                           | URL pública do app (em produção: `https://www.arcanakin.com.br`). Se ausente, usa `VERCEL_URL`.                                                                             |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Credenciais OAuth do Google Cloud.                                                                                                                                          |
| `RESEND_API_KEY`                            | Opcional. Chave do [Resend](https://resend.com) para os avisos por e-mail. Sem ela, os e-mails só são registrados no log.                                                   |
| `EMAIL_FROM`                                | Opcional. Remetente (padrão: `ArcanaKin <onboarding@resend.dev>`, que só entrega para o dono da conta Resend).                                                              |
| `CRON_SECRET`                               | Segredo (16+ caracteres) que a Vercel envia ao cron de lembretes (`/api/cron/reminders`).                                                                                   |
| `BLOB_READ_WRITE_TOKEN`                     | Opcional, só fora da Vercel. Na Vercel, ligar um Blob store **público** ao projeto cria `BLOB_STORE_ID` (OIDC). Sem nenhum dos dois, o envio de foto e logo fica desligado. |
| `SKIP_ENV_VALIDATION`                       | `1` para build/testes sem segredos reais (usado na CI).                                                                                                                     |

### Scripts

| Comando                                        | O que faz                                                                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`                                     | Sobe o app em modo desenvolvimento                                                                                 |
| `pnpm build`                                   | Build de produção                                                                                                  |
| `pnpm test`                                    | Testes unitários e de integração (Vitest)                                                                          |
| `pnpm test:coverage`                           | Testes com relatório de cobertura (com limites mínimos)                                                            |
| `pnpm test:e2e`                                | Testes ponta a ponta (Playwright) — rode `pnpm build` antes                                                        |
| `pnpm lint` / `pnpm format` / `pnpm typecheck` | Qualidade de código                                                                                                |
| `pnpm db:generate`                             | Gera migration SQL a partir do schema                                                                              |
| `pnpm db:migrate`                              | Aplica migrations no `DATABASE_URL`                                                                                |
| `pnpm db:studio`                               | Abre o Drizzle Studio                                                                                              |
| `pnpm --filter @boramarcar/web showcase`       | Refaz as capturas da página inicial (`public/showcase`) num banco local descartável — ver abaixo                   |
| `pnpm --filter @boramarcar/web openapi`        | Refaz a documentação da API v1 (`docs/api/openapi.json`) a partir das rotas; um teste avisa se ficou desatualizada |

### Capturas da página inicial

A seção "Veja por dentro" usa capturas reais de um grupo **fictício** (nada de produção). Quando a interface mudar, refaça:

```bash
# Postgres local, banco chamado "showcase…" (o script recusa qualquer outro, e apaga tudo nele)
createdb -h 127.0.0.1 -p 5433 showcase
export DATABASE_URL=postgres://<usuário>@127.0.0.1:5433/showcase
pnpm db:migrate && pnpm build
pnpm --filter @boramarcar/web showcase
```

O script semeia o grupo, importa os decks pelo Scryfall (precisa de rede; espera e tenta de novo se o Scryfall limitar), registra as partidas, cria três lojas com eventos em São Paulo e grava 9 telas em tema claro e escuro (`apps/web/public/showcase/*.webp`). Confira as imagens antes de comitar.

## App mobile (Expo)

O app fica em `apps/mobile` (Expo SDK 58 + Expo Router) e conversa com a mesma API v1 do site, pelo cliente tipado de `packages/api-client`. O login com Google usa o plugin Expo do Better Auth: o navegador do sistema abre o login e volta ao app pelo esquema `boramarcar://`; a sessão fica no SecureStore.

```bash
pnpm install
pnpm --filter @boramarcar/mobile start   # usa o site em produção
```

- **Testar no celular com o Expo Go** (sem build próprio), contra a produção:
  1. Na Vercel, adicione a variável `EXPO_GO_LOGIN=lan` (produção) e faça um novo deploy. Ela deixa o login do Google voltar para o Expo Go **só** em endereços de rede local (`exp://192.168…`, `10.…`, `172.16–31.…`); tire-a quando não estiver testando.
  2. `pnpm --filter @boramarcar/mobile start` e leia o QR code com a câmera (iPhone) ou com o Expo Go (Android), com o celular no mesmo Wi-Fi do computador.
  3. O app usa `https://www.arcanakin.com.br`; para outro servidor, `EXPO_PUBLIC_API_URL=https://…` (um IP da rede local não serve: o Google não volta para ele). A tela de entrada mostra o servidor e avisa se ele não responder.
- Sem `EXPO_GO_LOGIN`, a produção só aceita o link do app instalado (`arcanakin://`; o antigo `boramarcar://` continua aceito por um tempo) (_development build_ com `npx expo run:android|ios` ou `eas build --profile development`).
- Telas desta primeira versão: encontros (próximos, marcar encontro novo, detalhe e confirmação de presença), disponibilidade (melhores horários com atalho para marcar o encontro, horários avulsos e semanais, pular uma data), registrar partida pelo formulário (quem jogou, decks, vencedor ou empate e detalhes; partidas em times continuam no site), modo mesa (contador de vida no estilo do Lotus que registra a partida no encontro), ranking, meus decks (o deck abre no app: cartas por tipo, carta grande com verso e edição, curva, funções, nota e validação; editar continua no site) e conta (grupo ativo e sair).
- Textos em `apps/mobile/src/lib/i18n.ts` (português e inglês, pelo idioma do aparelho).

## Testes

- **Unitários** (`packages/core`): algoritmo de janelas de disponibilidade, ranking e validação de partidas, parser de listas, importadores Archidekt/Moxfield, cliente Scryfall (com `fetch` simulado) e análise de deck.
- **Integração** (`packages/db`): serviços rodando contra um **Postgres em memória (PGlite)** com as migrations reais aplicadas — grupos, disponibilidade, eventos, partidas, ranking, decks e proxies, incluindo regras de permissão.
- **Integração da API** (`apps/web`): os route handlers são chamados como o Next faria, com sessão simulada e PGlite, cobrindo o fluxo completo (criar grupo → disponibilidade → sugestão → evento → partida → ranking) e a importação de decks com Archidekt/Scryfall simulados.
- **Componentes**: Testing Library (jsdom) para a análise de deck.
- **E2E** (`apps/web/e2e`): Playwright contra o build de produção — página inicial, redirecionamentos de rotas protegidas, API sem sessão e idioma.

## Marca e design tokens

As cores vêm da paleta da marca (`packages/tokens/palette.json`: Arcano, Éter, Dourado, Mana, Noite e Pergaminho) e viram tokens em três camadas: a paleta, escalas derivadas (`brand`, `ink`, `gold`, `teal`) e **cores por função** que mudam com o tema (`canvas`, `surface`, `fg`, `fg-muted`, `line-strong`, `primary`, `accent`…). Os testes do pacote garantem contraste WCAG AA em todos os pares usados.

- **Site**: `apps/web/src/styles/tokens.css` é gerado (`pnpm --filter @boramarcar/tokens build:css`; um teste falha se ficar desatualizado). Use as classes por função (`bg-surface`, `text-fg-muted`, `border-line`) em vez de cores fixas.
- **App**: `apps/mobile/src/lib/theme.ts` lê os mesmos tokens.
- **Logotipo**: `apps/web/public/brand/logotipo.svg` (e `logotipo-claro.svg`); nos componentes, `<Logo>` desenha o mesmo traço com a cor do texto. O símbolo e o favicon ainda virão.

## Acessibilidade

A interface segue **WCAG 2.2 AA**. O lint (`jsx-a11y`), os testes de componentes (axe-core) e os testes E2E (axe em todas as telas, claro/escuro, desktop/mobile) bloqueiam regressões na CI. Nos PRs o E2E roda no perfil de computador; o de celular roda na `main` ou com o rótulo `e2e-completo` no PR. Regras e histórico de auditorias em [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) e [CLAUDE.md](CLAUDE.md).

A auditoria de segurança e estabilidade, com a lista do que falta corrigir, está em [docs/SEGURANCA.md](docs/SEGURANCA.md).

## Integração contínua

Em cada pull request (`.github/workflows/ci.yml`):

1. **Qualidade** — Prettier, ESLint e TypeScript.
2. **Testes** — Vitest com cobertura (falha abaixo dos limites) e resumo no PR.
3. **Migrations** — verifica se a migration foi gerada para o schema atual e aplica tudo em um Postgres 17 real.
4. **App mobile** — `expo export` empacota o app para Android e iOS (garante que o Metro resolve tudo no monorepo).
5. **Build e E2E** — `next build` e Playwright com Postgres real: smoke e auditoria de acessibilidade (axe) em todas as telas.

Recomendado: em _Settings → Branches_, proteger a `main` exigindo esses checks antes do merge.

O workflow `contract.yml` roda toda segunda-feira chamando Scryfall, Archidekt e Moxfield de verdade (os testes de PR usam respostas simuladas) e abre uma issue se alguma integração quebrar.

As migrations de produção rodam na build de produção da Vercel (`apps/web/scripts/vercel-build.sh`), logo antes do deploy. O workflow `migrate.yml` é só o botão manual de emergência (Actions → Run workflow; requer o secret `DATABASE_URL` no environment `production`).

## Deploy na Vercel

1. **Importe o repositório** na Vercel e defina **Root Directory = `apps/web`** (a Vercel detecta o pnpm workspace).
2. **Banco**: em _Storage → Marketplace_, adicione **Neon** (plano free) e conecte ao projeto — `DATABASE_URL` é criada automaticamente. Escolha a região `sa-east-1` (São Paulo), a mesma das funções (`gru1`, ver `apps/web/vercel.json`).
3. **Google OAuth**: no [Google Cloud Console](https://console.cloud.google.com/apis/credentials), crie um _OAuth Client ID_ (Web) com:
   - Origem autorizada: `https://SEU-DOMINIO`
   - URI de redirecionamento: `https://SEU-DOMINIO/api/auth/callback/google` (e `http://localhost:3000/api/auth/callback/google` para desenvolvimento)
4. **Variáveis** na Vercel: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e, para os e-mails, `RESEND_API_KEY` e `CRON_SECRET` (o cron diário de lembretes está em `apps/web/vercel.json`).
5. **Migrations**: rodam automaticamente no build de produção (`apps/web/scripts/vercel-build.sh`), usando `DATABASE_URL_UNPOOLED` (criada pela integração do Neon) ou `DATABASE_URL`. Se a migration falhar, o deploy falha e a versão anterior continua no ar. Em previews, só migram com `MIGRATE_ON_BUILD=1` (use apenas com um branch do Neon por preview).

> Deploys de preview usam URLs diferentes a cada PR; o login do Google só funciona nas URLs cadastradas. Veja o item correspondente no roadmap.

## API

Todas as rotas exigem sessão (cookie do Better Auth; no mobile, bearer token — planejado) e respondem JSON. Erros seguem o formato `{ "error": { "code": "invalid_input" | "unauthorized" | "forbidden" | "not_found" | "conflict" | "upstream_error", "message": "..." } }`.

| Método         | Rota                                            | Descrição                                                                 |
| -------------- | ----------------------------------------------- | ------------------------------------------------------------------------- |
| `GET/POST`     | `/api/v1/groups`                                | Listar / criar grupos                                                     |
| `POST`         | `/api/v1/groups/join`                           | Entrar com código de convite                                              |
| `POST`         | `/api/v1/groups/:groupId/invite`                | Gerar novo código de convite (dono/admin)                                 |
| `GET`          | `/api/v1/groups/:groupId/members`               | Membros                                                                   |
| `PATCH/DELETE` | `/api/v1/groups/:groupId/members/:userId`       | Mudar papel / remover membro (ou sair, se for você)                       |
| `POST`         | `/api/v1/groups/:groupId/transfer`              | Transferir a posse do grupo                                               |
| `GET/POST`     | `/api/v1/groups/:groupId/locations`             | Locais de jogo                                                            |
| `GET/POST`     | `/api/v1/groups/:groupId/availability`          | Disponibilidade (`?from&to`)                                              |
| `GET`          | `/api/v1/groups/:groupId/availability/windows`  | Janelas sugeridas (`?minPlayers=4&minDurationMinutes=120`)                |
| `DELETE`       | `/api/v1/availability/:slotId`                  | Remover disponibilidade própria                                           |
| `PUT`          | `/api/v1/groups/:groupId/availability/range`    | Marcar/desmarcar um intervalo (grade semanal)                             |
| `GET/POST`     | `/api/v1/groups/:groupId/availability-rules`    | Disponibilidade semanal (`{weekdays, startTime, endTime, timeZone}`)      |
| `DELETE`       | `/api/v1/availability-rules/:ruleId`            | Remover regra semanal própria                                             |
| `PUT`          | `/api/v1/availability-rules/:ruleId/exceptions` | Pular/voltar uma data (`{date, skip}`)                                    |
| `GET/POST`     | `/api/v1/groups/:groupId/events`                | Encontros (`?when=upcoming\|past`)                                        |
| `GET`          | `/api/v1/events/:eventId`                       | Encontro com participantes e partidas                                     |
| `PATCH`        | `/api/v1/events/:eventId`                       | Editar encontro ou mudar status (`scheduled`, `cancelled`, `finished`)    |
| `GET`          | `/api/v1/events/:eventId/ics`                   | Arquivo iCalendar do encontro                                             |
| `PUT`          | `/api/v1/events/:eventId/rsvp`                  | Confirmar presença                                                        |
| `POST`         | `/api/v1/events/:eventId/games`                 | Registrar partida (`format`, times, detalhes opcionais)                   |
| `PUT/DELETE`   | `/api/v1/games/:gameId`                         | Editar / remover partida                                                  |
| `GET/PATCH`    | `/api/v1/groups/:groupId/settings`              | Configurações do grupo (mesa, duração, pontos, tipo padrão)               |
| `GET`          | `/api/v1/groups/:groupId/ranking`               | Ranking (`?from&to&format`)                                               |
| `GET`          | `/api/v1/groups/:groupId/stats`                 | Estatísticas (`?from&to&format`): sequências, confronto direto, decks     |
| `GET/POST`     | `/api/v1/groups/:groupId/seasons`               | Temporadas do ranking (criar: dono/admin)                                 |
| `DELETE`       | `/api/v1/seasons/:seasonId`                     | Remover temporada                                                         |
| `PATCH`        | `/api/v1/decks/:deckId`                         | Renomear, mudar tipo de jogo ou visibilidade (`private\|group\|public`)   |
| `PUT`          | `/api/v1/decks/:deckId/lines`                   | Editor: quantidade e proxies de uma carta num board (0 remove)            |
| `POST`         | `/api/v1/decks/:deckId/sync`                    | Atualizar pela origem ou por lista colada (`{text?}`), mantendo proxies   |
| `GET`          | `/api/v1/decks/:deckId/export`                  | Lista em texto (`?format=plain\|proxies&download=1`)                      |
| `GET`          | `/api/v1/decks/:deckId/proxies`                 | PDF para imprimir proxies (`?which=proxies\|all&page=a4\|letter`)         |
| `GET`          | `/api/v1/players/:userId`                       | Perfil do jogador (quem divide grupo): resumo, conquistas, decks visíveis |
| `GET`          | `/api/v1/cards/autocomplete`                    | Sugestões de nomes de carta (Scryfall, `?q=`)                             |
| `GET/POST`     | `/api/v1/decks`                                 | Listar / importar deck (`{kind:"url",url}` ou `{kind:"text",name,text}`)  |
| `GET/DELETE`   | `/api/v1/decks/:deckId`                         | Deck com análise / remover                                                |
| `PATCH`        | `/api/v1/decks/:deckId/cards/:cardId`           | Marcar proxy (`{isProxy}`)                                                |
| `PUT`          | `/api/v1/me/active-group`                       | Trocar grupo ativo                                                        |
| `GET/PUT`      | `/api/v1/me/preferences`                        | Fuso horário e idioma (`{timeZone, locale}`)                              |
| `GET`          | `/api/health`                                   | Health check                                                              |

## Contribuindo

1. Crie uma branch a partir da `main` (`feat/...`, `fix/...`).
2. Mantenha as regras de negócio em `packages/core` (puras e testadas) e o acesso a dados em `packages/db/src/services`.
3. Mudou o schema? `pnpm db:generate` e faça commit da migration.
4. Textos novos vão em `apps/web/messages/pt-BR.json` **e** `en.json` (há teste que garante as mesmas chaves).
5. Abra o PR — a CI precisa passar.

## Créditos e avisos

Dados de cartas fornecidos pela [Scryfall](https://scryfall.com/docs/api). Importação de decks do [Archidekt](https://archidekt.com/) e [Moxfield](https://moxfield.com/).

ArcanaKin é um projeto de fãs e não é afiliado à Wizards of the Coast. Magic: The Gathering é marca registrada da Wizards of the Coast LLC.
