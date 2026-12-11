# Arquitetura

_Revisado em 12/11/2026._

## Visão geral

```mermaid
flowchart LR
  subgraph Clientes
    W[Navegador<br/>Next.js RSC + componentes cliente]
    M[App mobile<br/>Expo + Expo Router]
  end
  subgraph Vercel
    P[proxy.ts<br/>CSP com nonce + checagem otimista de sessão]
    R[Server Components<br/>páginas]
    A[Route handlers<br/>/api/v1/*]
    AU[Better Auth<br/>/api/auth/*]
  end
  subgraph Pacotes
    DB[packages/db<br/>serviços + Drizzle]
    C[packages/core<br/>regras de domínio]
  end
  N[(Neon Postgres)]
  G[Google OAuth]
  S[Scryfall API]
  X[Archidekt / Moxfield]

  W --> P --> R
  W --> A
  M -- cookie da sessão (SecureStore) --> A
  W --> AU --> G
  R --> DB
  A --> DB
  DB --> C
  DB --> N
  AU --> N
  A --> S
  A --> X
```

### Camadas

| Camada  | Onde            | Responsabilidade                                                                                                                                                                      | Depende de                  |
| ------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| Domínio | `packages/core` | Regras puras: janelas de disponibilidade, validação de partidas, ranking, parsing/importação de decks, cliente Scryfall (com `fetch` injetado), análise de deck. Sem banco, sem Next. | `zod`                       |
| Dados   | `packages/db`   | Schema Drizzle, migrations, **serviços** (casos de uso que leem/escrevem no banco e aplicam regras do core, incluindo permissões).                                                    | `core`, `drizzle-orm`, `pg` |
| Web     | `apps/web`      | UI (Server Components para leitura, componentes cliente chamando a API para escrita), API REST fina (auth + validação Zod + serviço), autenticação e i18n.                            | `db`, `core`, Next.js       |

Por que assim:

- **Web e mobile pela mesma API.** O app Expo (`apps/mobile`, ver "App mobile") consome a mesma API REST (`/api/v1`) pelo `@boramarcar/api-client` e importa `@boramarcar/core` para lógica de cliente. Nada em `core` depende de Node, React ou banco.
- **Documentação da API** (`docs/api/openapi.json`, OpenAPI 3.1): gerada das rotas por `pnpm --filter @boramarcar/web openapi` (`apps/web/scripts/openapi`). Um leitor estático acha caminhos, métodos, login, status e a descrição (o comentário `/** … */` acima do método); só na geração, um plugin do Vite expõe os schemas de `parseJson`/`parseQuery` de cada rota, convertidos em JSON Schema (`z.toJSONSchema`, datas como `date-time`). As respostas ficam no cliente tipado. `openapi.test.ts` falha se uma rota, um método, uma descrição ou o login mudarem sem regenerar; o arquivo fica fora do Prettier.
- **Testabilidade.** Regras ficam em funções puras (testes unitários rápidos); serviços são testados contra Postgres real em memória (PGlite) com as migrations de verdade; route handlers são testados chamando as funções exportadas.
- **Rotas finas.** Cada route handler só autentica, valida a entrada com Zod e chama um serviço. O wrapper `authed()` em `apps/web/src/server/http.ts` converte `DomainError` em status HTTP.
- **Matriz de autorização** (`api/v1/__tests__/autorizacao.test.ts`): cada rota com ID na URL é chamada por quem não é do grupo e, nas ações de dono/admin, por um membro comum; exige 403/404 e nenhum dado do recurso no corpo (nome do grupo, título do encontro, endereço, decks, e-mail). Controles confirmam que os mesmos IDs funcionam para quem tem acesso.

### Erros

`DomainError(code, message)` (em `core`) é a única forma de sinalizar erros esperados. Códigos e status:

| Código           | HTTP                                       |
| ---------------- | ------------------------------------------ |
| `invalid_input`  | 400                                        |
| `unauthorized`   | 401                                        |
| `forbidden`      | 403                                        |
| `not_found`      | 404                                        |
| `conflict`       | 409                                        |
| `upstream_error` | 502 (Archidekt/Moxfield/Scryfall falharam) |

A UI traduz o código com `errors.<code>` nas mensagens.

## Modelo de dados

```mermaid
erDiagram
  user ||--o{ group_members : participa
  groups ||--o{ group_members : tem
  groups ||--o{ locations : tem
  groups ||--o{ availability_slots : recebe
  user ||--o{ availability_slots : marca
  availability_slots ||--o{ availability_slot_locations : aceita
  locations ||--o{ availability_slot_locations : ""
  groups ||--o{ events : agenda
  locations |o--o{ events : sedia
  events ||--o{ event_participants : tem
  events ||--o{ games : tem
  games ||--o{ game_players : tem
  user ||--o{ game_players : joga
  decks |o--o{ game_players : "usado em"
  user ||--o{ decks : possui
  decks ||--o{ deck_cards : contém
  cards |o--o{ deck_cards : descreve
```

- `user`, `session`, `account`, `verification`: tabelas do Better Auth.
- `availability_slots` + `availability_slot_locations`: um intervalo de tempo de um jogador; sem locais vinculados = "qualquer local".
- `games.group_id` é desnormalizado para consultas de ranking por grupo.
- `game_players.result` ∈ `win | loss | draw`; validação: no máximo um vencedor; com vencedor não há empate; sem vencedor alguém empatou.
- `cards` é um **cache** do Scryfall (por `scryfall_id`); `deck_cards.card_name` guarda o nome mesmo quando a carta não foi encontrada.
- `deck_cards.is_proxy`: uma mesma carta pode ter uma linha original e outra proxy (índice único por deck/board/nome/proxy).

## Algoritmos

### Janelas de disponibilidade (`core/availability`)

Varredura de intervalos: os limites de todos os intervalos dividem a linha do tempo em segmentos; para cada local candidato e segmento, contamos quem está disponível e aceita aquele local (ou qualquer local). Segmentos contíguos com o mesmo conjunto de jogadores são unidos, janelas menores que a duração mínima são descartadas, e o resultado é ordenado por número de jogadores, duração e horário. Complexidade O(L · S · N) — irrelevante para grupos de amigos.

### Ranking (`core/ranking`)

Pontos configuráveis (padrão: vitória 3, empate 1, derrota 0). Desempate: pontos → vitórias → % de vitórias → menos jogos. Jogadores empatados em todos os critérios dividem a posição.

### Tipos de jogo (`core/games`)

Cada partida tem um `format` (texto, para poder adicionar tipos sem migration) com regras em `FORMAT_RULES`: **todos contra todos** (Commander, Brawl, Oathbreaker, Outro — 2 a 8 jogadores, um vencedor ou empate), **duelo** (Standard, Pioneer, Modern, Legacy, Vintage, Pauper, Draft, Selado — 2 jogadores) e **times** (Two-Headed Giant — dois times de 2; vence o time inteiro, então há 2 vencedores). Detalhes opcionais para estatísticas: quem começou, turno em que acabou, duração e ordem de eliminação. As configurações do grupo (`groups`: mesa, duração mínima, pontos e tipo padrão) valem para sugestões de horário, ranking e formulário de partida.

### Estatísticas e temporadas (`core/stats`)

`computeGroupStats` percorre as partidas em ordem cronológica: sequências de vitórias (atual e melhor), quem começou e venceu, quem saiu primeiro (menor ordem de eliminação), confronto direto (só adversários — em times, colegas não contam), vitórias por posição na mesa (só todos contra todos com 3+ jogadores), médias de turno e duração, e decks (partidas, vitórias, %). O serviço junta nomes, capas dos decks e agrupa por comandante. `resolvePeriod` traduz o filtro da página (todas, últimos 30 dias, este ano no fuso do usuário, ou uma temporada da tabela `seasons`, com fim exclusivo) em `[from, to)`, usado igualmente pelo ranking e pelas estatísticas.

### Análise de deck (`core/analysis`)

A análise depende do **formato do deck** (`decks.format`, escolhido na importação ou detectado no Archidekt/Moxfield; `formats.ts` tem o perfil de cada um):

| Perfil     | Formatos                                                                                  | Regras verificadas                                          | Nota |
| ---------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ---- |
| Comandante | Commander (100, 1–2 comandantes), Brawl (100, 1), Oathbreaker (60, planeswalker + mágica) | tamanho exato, singleton, identidade de cor                 | sim  |
| Construído | Standard, Pioneer, Modern, Legacy, Vintage, Pauper, Two-Headed Giant                      | mínimo 60, até 4 cópias (principal + reserva), reserva ≤ 15 | não  |
| Limitado   | Draft, Selado                                                                             | mínimo 40                                                   | não  |
| Livre      | Outro                                                                                     | só cartas desconhecidas                                     | não  |

Banidas, restritas (1 cópia) e cartas fora do formato são conferidas pelo campo `legalities` do Scryfall (guardado em `cards.legalities`, atualizado pelo cron diário); básicos não são apontados. Formatos sem lista (limitados, Two-Headed Giant, Outro) não conferem.

1. **Funções** (4.5): as do **Scryfall Tagger** (`otag:ramp`, `card-advantage`, `removal`, `sweeper`, `tutor`, `protection`, `recursion`, `counterspell`), guardadas em `cards.roles` por 30 dias; enquanto a carta não foi consultada, vale a heurística por regex no texto. A tela mostra quantas cartas vieram do Tagger.
2. Curva de mana (principal, sem terrenos), símbolos por cor, CMC médio.
3. **Nota 0–100** só nos formatos com comandante: terrenos (25), ramp (20), compra (20), remoção (15), wipes (10), curva (10), com metas do perfil (Oathbreaker tem metas menores).
4. **Alternativas** (4.6): `GET /api/v1/decks/:id/alternatives?role&maxCmc` busca no Scryfall `id<=<cores> otag:<função> f:<formato> cmc<=N` ordenado por EDHREC e tira as cartas que já estão no deck.
   - **Melhore com o que você já tem** (17.2): `GET /api/v1/decks/:id/upgrades` (só o dono) pega as funções da nota abaixo da meta do formato e, para cada uma, as cartas da coleção que fazem a função (`cardRoles`: Tagger ou texto), na identidade de cor, legais no formato e fora do deck, com cópia livre primeiro (`collectionCandidates` no banco, `collectionUpgrades` no core). As alternativas aceitam `sort=price` (as mais baratas, com `priceBrl` pela PTAX).
5. **Bracket** (4.7, só Commander): `estimateBracket` aplica as regras objetivas dos brackets oficiais (Game Changers: nenhum até o 2, até 3 no 3; destruição em massa de terrenos e turnos extras encadeados → 4+; combo de duas cartas → 4+, "talvez de duas" → 3+). Os sinais vêm do endpoint `estimate-bracket` do **Commander Spellbook** e ficam em `decks.bracket_signals` com o hash da lista (`bracket_hash`); se a lista mudou, a tela usa só os Game Changers do Scryfall até a próxima consulta. O resultado é um mínimo — intenção e velocidade ficam com a mesa. Na tela, vira uma **lista de progresso** (`bracketChecklist`): trilha de 1 a 5 com o deck posicionado (1–2 e 4–5 pela intenção), quantos critérios já contam e um card por critério — marcado quando conta, com contador por degrau (casas verdes, douradas e vermelhas), o bracket a que leva, se define o mínimo e quanto falta para subir (ou tirar para descer). Sem o Spellbook, só os Game Changers aparecem conferidos.
6. **Base de mana** (4.8): terrenos que geram cada cor (`cards.produced_mana`) contra uma meta proporcional aos símbolos, com mínimo de 10 (Commander) ou 7 (60 cartas) para splash.
7. **Gráficos interativos** (4.11): a curva mostra as cartas de cada custo (`cardsByCurve`) e cada componente da nota traz a meta usada (`ScoreComponent.target`) para a tela explicar o cálculo.
8. **Comparação** (4.10): os [termos do EDHREC](https://edhrec.com/terms) proíbem consultas automáticas e limitam o uso a fins pessoais, então a média vem dos **decks do próprio app** com o mesmo conjunto de comandantes que a pessoa pode ver (os dela, públicos e de grupo de quem divide grupo com ela; até 50): nota, terrenos, CMC e funções, cartas presentes em ≥ 50% deles que faltam no deck e escolhas próprias. A popularidade por carta usa o `edhrec_rank` que o **Scryfall** publica na API dele; o EDHREC entra só como link para a página do comandante.
9. **Mão inicial** (4.9): hipergeométrica — distribuição de terrenos na mão de 7, chance de 2–4 terrenos, jogada de terreno em todos os turnos até o 2–5 (jogando primeiro/depois) e ramp até o turno 2–3.

**Atualização dos dados externos** (`server/deck-analysis.ts`): depois de importar ou sincronizar (e ao abrir um deck com dados velhos), `refreshDeckAnalysis` roda após a resposta (`after`) e, em etapas independentes, completa a mana produzida de cartas de cache antigo, consulta o Tagger (~8 funções × 2–3 buscas de até 1000 caracteres, 100 ms entre elas) e o Spellbook. O botão "Atualizar análise" chama `POST /api/v1/decks/:id/analysis`.

## Locais do grupo e mapas

Locais (`locations`) têm nome, endereço, complemento, coordenadas (`lat`/`lng`), anfitrião e quem cadastrou. Qualquer membro cadastra; editar e remover cabe a dono/admin, a quem cadastrou e ao anfitrião. Remover um local deixa os encontros com "local a definir".

- **Autocompletar**: `GET /api/v1/places?q=` chama o [Photon](https://photon.komoot.io) (OpenStreetMap), que aceita busca enquanto se digita (o Nominatim não aceita). O servidor guarda as buscas por 24 h em memória e o campo espera 400 ms sem digitação e 3 letras; os resultados priorizam a região do primeiro local do grupo.
- **Número da casa**: no Brasil o OpenStreetMap raramente tem a numeração, então o Photon devolve só a rua. Quando o texto digitado tem número (`houseNumberFrom`, ignora CEP), a sugestão da rua leva o número no rótulo e vem marcada como `approximate`; ao escolhê-la, o formulário chama `GET /api/v1/places/locate?q=` uma vez, que busca o endereço no [Nominatim](https://nominatim.org) (também usa a numeração interpolada) e só aceita resultado com `house_number`. Achou: o pino vai para o número. Não achou: o pino fica na rua e o formulário avisa para arrastá-lo; o endereço salvo mantém o número. Respostas também ficam 24 h em cache.
- **Mapa**: Leaflet com os tiles do OpenStreetMap e o crédito exigido; o pino é um `divIcon` em CSS. No formulário, clicar no mapa ou arrastar o pino ajusta as coordenadas.
- **Rotas**: `directionsLinks` (core) monta os links para Google Maps, Apple Maps, Waze e OpenStreetMap (coordenadas ou, sem elas, o endereço).
- Na página do encontro aparece o local com mapa e rotas.

## Modo mesa (contador de vida)

`/mesa/:encontro` abre em tela cheia (fora do layout do app) para o celular deitado no meio da mesa, no estilo dos contadores de mesa como o Lotus: uma área por jogador (2 a 6), virada para quem senta daquele lado (sentido horário a partir do canto superior esquerdo), toque nas metades para ±1 e segurar para ±10, total recente ("−2") que some em 1,5 s, e um botão central com desfazer, d20, moeda, sorteio de quem começa, **trocar lugares** (toca-se em dois jogadores e eles trocam de área, para a tela refletir onde cada um sentou; a ordem vira o `seat` da partida e dá para desfazer) e encerrar.

- Lógica pura em `core/table` (`tableReducer`): vida, dano de comandante por origem (também tira vida), veneno, energia, experiência, imposto do comandante, monarca, concessão e desfazer. Derrota por vida ≤ 0, 10 de veneno, 21 de um mesmo comandante (só formatos com comandante) ou desistência; a ordem de eliminação vem do passo em que cada um caiu.
- A partida fica no `localStorage` do aparelho (continua depois de recarregar ou bloquear a tela) e a tela fica acesa com a Wake Lock API quando o navegador permite.
- Ao encerrar, o resultado sugerido (último vivo vence; os demais na ordem em que caíram) é conferido e salvo com `POST /api/v1/events/:id/games` (formato, quem começou, turno, duração).
- Formatos de time (Two-Headed Giant) continuam no formulário do encontro.
- **No app** (`apps/mobile/src/app/mesa/[id].tsx`): o mesmo reducer e a mesma disposição (`tableLayout`/`tableRows` do core; cada área é girada com `transform`), com toque ±1 e segurar ±10 (`onLongPress` repete a cada 0,6 s), vibração leve (`expo-haptics`), tela acesa (`expo-keep-awake`) e a partida salva num arquivo por encontro (`expo-file-system`). Os dados da mesa vêm de `GET /api/v1/events/:id/table` (jogadores do grupo, confirmados primeiro, com os decks de cada um, e o formato padrão), o mesmo `getTableSetup` da página do site.

- **Mesa equilibrada** (17.4): o modo mesa recebe o bracket estimado de cada deck (`getTableSetup`, mesma conta das listas: 2 = 1–2, 3, 4 = 4–5). Em formatos com comandante, `tableBalance` (`core/table/balance.ts`) avisa quando um deck escolhido está **2 brackets ou mais** acima do mais baixo da mesa e sugere, para quem está acima, um deck dele mais perto do resto (botão "Usar …"); não trava o começo. No fim, "A partida foi equilibrada?" é opcional (fora das mesas de torneio) e vai junto com a partida: `games.balance` (`balanced`/`dominated`), gravado só ao registrar (editar não apaga), para calibrar o Bracket Arcana.

## Página inicial

`/` é pública e igual para todos (não redireciona mais quem já entrou): apresentação, funcionalidades, fontes de dados, metodologia da análise (os pontos da nota vêm de `ROLE_POINTS` do core), valores e o convite para os testes (e-mail). O menu superior leva ao painel (ou faz o login com o Google, que volta para `/painel`). O topo segue o visual da plataforma (fundo pergaminho, título em Fraunces, etiqueta dourada) com uma prévia do app montada com os mesmos cartões das telas (`components/home/app-preview.tsx`: próximo encontro, "a mesa fechou!" e placar da noite, com dados fictícios e lida como uma imagem só).

## Notificações por e-mail

- **Quando**: encontro novo (grupo todo), encontro alterado ou cancelado (quem não recusou), lembrete das próximas 24h (cron diário da Vercel em `/api/cron/reminders`, protegido por `CRON_SECRET`) e "a mesa fechou!" (depois de alguém marcar disponibilidade, se surge uma janela nos próximos 14 dias sem encontro marcado). Quem fez a ação não recebe o próprio aviso.
- **Uma vez só**: o lembrete marca `events.reminder_sent_at` com um `UPDATE ... WHERE reminder_sent_at IS NULL` (remarcar zera o campo); "a mesa fechou!" grava a chave `dia|local` em `window_notifications` (`ON CONFLICT DO NOTHING`).
- **Sem atrasar a resposta**: as rotas agendam o envio com `after()` do Next (`server/background.ts`); erros vão para o log e não afetam a ação do usuário.
- **Conteúdo**: `server/email.ts` monta HTML (texto escapado) e texto puro no idioma (`user.locale`) e no fuso (`user.time_zone`) de quem recebe, com o `.ics` anexo (mesmo UID/SEQUENCE do download, então a agenda atualiza o evento). `core/email` fala com a API do Resend, um e-mail por destinatário.
- **Opt-out**: `user.email_notifications`, no perfil. Sem `RESEND_API_KEY`, nada é enviado.

## Notificações push (app)

- **Mesmos avisos do e-mail** (encontro novo, alterado, cancelado, lembrete e "a mesa fechou!"), com a mesma regra de quem recebe, mas sem depender do opt-out de e-mail: quem não quer push simplesmente não liga no celular. Saem junto com os e-mails em `server/notify.ts`; uma falha num canal não afeta o outro.
- **Aparelhos**: tabela `push_tokens` (token do Expo → pessoa, plataforma, último uso). `POST/DELETE /api/v1/me/push-tokens` (o token é validado no formato do Expo). Se outra pessoa entrar no mesmo celular, o token passa para ela. Excluir a conta apaga os tokens; a exportação de dados lista os aparelhos (sem o token).
- **Envio** (`core/push`, `server/push.ts`): API do Expo Push em lotes de 100, com tempo máximo; tokens que voltam como `DeviceNotRegistered` são apagados. Texto curto no idioma e fuso de quem recebe (namespace `push` das mensagens) e `data.url` com a tela do app (`/encontros/:id` ou `/disponibilidade`). `PUSH_NOTIFICATIONS=off` desliga; `EXPO_ACCESS_TOKEN` só se a segurança extra do Expo estiver ligada.
- **App** (`lib/push.ts`, `components/push-setting.tsx`): "Avisos neste celular" na Conta; a permissão do sistema só é pedida ao ligar. A escolha fica no SecureStore; ao entrar, o token é renovado. Tocar num aviso abre a tela dele (também com o app fechado). Sair da conta desliga os avisos do aparelho. Canal `default` no Android e ícone monocromático (`assets/notification-icon.png`). Push remoto precisa de build próprio (EAS) com `extra.eas.projectId`; no Expo Go do Android não funciona.

## Feedback do beta (8.4)

- **Onde**: "Enviar feedback" no menu da conta e no rodapé (site, `/feedback?de=<página>`) e na Conta do app (`app/feedback.tsx`). Tipo (problema, ideia, outro) e mensagem (até 2.000 caracteres).
- **Servidor**: `POST /api/v1/feedback` (10 por hora por pessoa) grava em `feedback` (pessoa, tipo, texto, **só o caminho** da página — sem query string —, plataforma) e, depois de responder, manda um e-mail para `ADMIN_EMAILS` (texto escapado) com o nome e o e-mail de quem enviou, para responder. Sem `ADMIN_EMAILS`, fica só no banco.
- **LGPD**: entra na exportação de dados, sai na exclusão de conta e está na política de privacidade (legítimo interesse).

## Métricas do beta (8.3)

- **Métrica norte**: grupos ativos — grupos com ao menos uma partida registrada nos últimos 28 dias (`METRICS_WINDOW_DAYS`) — e a retenção (quantos dos ativos no período anterior continuam ativos).
- **Consulta** (`db/services/metrics.ts`, `getProductMetrics`): só contagens agregadas, direto do banco, sem eventos de rastreamento nem dados de pessoas. Ativação de grupos novos (3+ pessoas, encontro marcado, entradas por convite), encontros (aconteceram, fecharam a mesa, viraram partida), pessoas (novas, com disponibilidade), decks importados e partidas com deck. Cobre também a medição de ativação do onboarding (7.6) por estes passos.
- **Onde ver**: `/admin` (só para `ADMIN_EMAILS`; para os demais, 404 e fora da navegação; `noindex`), com o feedback recente. Toda segunda-feira (UTC) o cron diário (`/api/cron/reminders`) manda o resumo por e-mail para `ADMIN_EMAILS`, com o link da página.

## Beta assistido (8.5)

- **Quem decide quando começa**: quem está em `ADMIN_EMAILS`, no `/admin` (seção "Beta assistido"): escolhe os grupos e uma **data única de início** (0h no fuso de quem administra), ou "Começar agora"; sem data, fica em rascunho. Dá para adiar (mudar a data) ou encerrar antes (dois cliques). O beta dura 8 semanas (`BETA_WEEKS`, `core/beta`: fases `draft`, `scheduled`, `running`, `ended`).
- **Banco**: `beta_program` (uma linha: `starts_at`, `ended_at`) e `beta_groups` (grupo e `welcomed_at`). Sem dados de pessoas; sai junto com o grupo.
- **Para o grupo**, só depois do início: faixa "Seu grupo está no beta" no painel (semana N de 8, link do feedback; "Dispensar" guarda `beta-banner-dismissed` em `onboarding_steps`) e um e-mail de boas-vindas por pessoa (respeita quem desligou os e-mails). O envio marca `welcomed_at` antes de mandar (sem duplicar): sai ao salvar com o beta rodando e no cron diário (para a data marcada).
- **Acompanhamento**: tabela por grupo do beta no `/admin` (pessoas, encontros, partidas e última partida desde o início; boas-vindas enviadas).
- **API**: `GET`/`PUT /api/v1/admin/beta` e `POST /api/v1/admin/beta/encerrar`; 404 para quem não é admin.

## Onboarding (Fase 7)

- **Progresso** (`db/services/onboarding.ts`): os passos são calculados dos dados — disponibilidade no grupo ativo (regra semanal ou horário futuro), grupo com 3+ pessoas (`TABLE_SIZE`, uma mesa de Commander), resposta a algum encontro, deck importado. Quem fez a ação por outro caminho já aparece com o passo feito. A tabela `onboarding_steps` guarda só o que não dá para deduzir (`checklist-dismissed`, `guide-skipped`), via `POST /api/v1/me/onboarding`; entra na exportação e sai na exclusão de conta.
- **Primeiros passos** (`components/first-steps.tsx`, no painel, logo abaixo do destaque): some quando tudo está feito ou ao dispensar (o foco volta para o conteúdo principal).
- **Convite** (`/convite/:codigo`): antes de entrar, primeiros nomes de quem já está (até 8, "e mais N"), o próximo encontro (título e data, sem endereço) e "como funciona" em três passos. Nada de e-mail, foto ou endereço, porque o link circula. Depois de entrar, `/disponibilidade?bemvindo=1` dá as boas-vindas com atalhos para o horário semanal e o dia específico.

## Perfis, visibilidade e conquistas

- **Visibilidade do deck** (`decks.visibility`): `private` (só o dono), `group` (padrão: quem divide grupo com o dono) e `public` (qualquer pessoa com conta e o link). Vale para a página do deck e para o perfil.
- **Perfil do jogador** (`/jogadores/:id`, API `/api/v1/players/:id`): só para quem divide um grupo (senão, 404 — não revela quem usa o app). Mostra resumo, títulos de temporada, conquistas e decks visíveis; e-mail e grupos que não são em comum só para o próprio jogador.
- **Conquistas** (`core/achievements`): calculadas na hora a partir das partidas (sem tabela), em ordem cronológica, com a data em que cada objetivo foi alcançado — editar ou remover uma partida recalcula tudo. "Campeão da temporada" usa o ranking de cada temporada encerrada.

## Preços em reais

O Scryfall só tem preço em dólar. O valor em reais é **conversão** pelo dólar PTAX de venda do Banco Central (API pública `olinda.bcb.gov.br`, sem chave), guardado por 6 h na memória da instância e no cache compartilhado do banco (ver "Serviços externos"); se o BCB falhar, a página mostra só US$. A LigaMagic não tem API pública e bloqueia acesso automático, então cada carta tem um link "Ver preço na LigaMagic" em vez de copiar preços de lá. O teste de contrato semanal também chama a PTAX.

## Edições das cartas

Cada linha de `deck_cards` aponta para uma impressão (`scryfall_id`); o índice único é `(deck, board, carta, coalesce(scryfall_id, ''), proxy)`, então a mesma carta pode estar em várias edições, cada uma com suas cópias proxy. `cards` guarda `set_code`, `set_name` e `collector_number`.

- **Importação**: Archidekt/Moxfield trazem o id da impressão; na lista colada, `1 Sol Ring (CMM) 400` vira o identificador `{set, collector_number}` de `/cards/collection` (se não existir, tenta pelo nome). O cache só é reaproveitado quando é a impressão pedida (`isRequestedPrint`).
- **Editor**: `GET /api/v1/cards/prints?name=` lista as impressões em papel em inglês e em português (`unique=prints`, mais novas primeiro; ver "Cartas em português"); `POST /api/v1/decks/:id/lines/print` move N cópias para outra edição (reais primeiro, depois proxies) e junta com a linha existente. `PUT …/lines` aceita `scryfallId` para mexer só numa edição; sem ele (e sem carta), vale para todas. O diálogo de edição escolhe quantas cópias mudam (o resto fica na edição atual, numa pilha separada).
- **Adicionar carta** (`POST …/lines`, `addDeckCopies`): as cópias novas entram na impressão padrão do Scryfall (a busca por nome; o cache só se o Scryfall não responder) e somam só com a linha dessa mesma impressão. Antes somavam na primeira edição do deck: com cópias que já tinham mudado de edição, as novas ficavam presas na mesma pilha.
- **Exportação**: `1 Sol Ring (CMM) 400`, aceito por Moxfield, Archidekt e Arena — e reimportável aqui com a mesma edição.
- A validação de cópias (singleton, 4 cópias) soma todas as edições pelo nome; a folha de proxies e o preço usam a imagem e o preço de cada edição.

## Cartas em português

O app guarda o nome **em inglês** (o do Scryfall) e traduz na entrada e na saída:

- **Dicionário de nomes** (`card_names`: nome impresso normalizado → nome em inglês, por língua): preenchido pelo cron a partir das impressões em português do Scryfall (`fetchPrintedNamesPage`, uma volta em alguns dias, refeita a cada 30) e aprendido na hora quando uma lista traz um nome desconhecido (busca do nome impresso). `resolveListNames` (`server/card-names.ts`) resolve listas da LigaMagic, da câmera e do "Adicionar carta" com nomes em português.
- **Texto da carta** (`card_translations`: nome, tipo, texto e faces impressos por `oracle_id`, preenchidos na mesma página do cron; `GET /api/v1/cards/translation`): a janela da carta mostra o texto em português para quem usa a interface em português (`usePrintedTranslation`), com o original em inglês a um toque.
- **Imagem em português** (`cards.lang`, migration `0056`): cada impressão guarda a língua. A escolha de edição (`fetchScryfallPrints`) traz as em inglês e em português (`lang:en or lang:pt`), com o selo "Português" (o filtro aceita "português"/"pt"); o cache das listas de edições subiu para `prints:v4`. Quem **escreve o nome em português** (importação, coleção, "Adicionar carta", câmera) recebe uma edição em português, se o Scryfall tiver (`withPortuguesePrints`: uma busca em lote por `oracle_id`, `fetchScryfallPrintsInLang`); quem escreve em inglês ou escolhe a edição continua com a que pediu. A câmera já buscava a impressão pela edição, número e língua lidos.
- **Preço**: o Scryfall raramente tem preço para impressões em outras línguas. `upsertCards` preenche o preço (comum e foil) da impressão em português com o da edição em inglês da mesma carta (do mesmo lote ou do cache), para o valor do deck e da coleção não sumir; regravar sem a língua não apaga a já conhecida.

## Cartas de duas faces

Cartas de transformar, MDFC e afins vêm do Scryfall sem `image_uris` no topo e com uma imagem por face em `card_faces`; guardamos a frente em `image_uri` e o verso em `back_image_uri`/`back_name` (cartas divididas e aventuras têm uma imagem só e ficam sem verso). Na grade, o botão "Virar" troca a imagem; no diálogo, "Frente"/"Verso". Na folha de proxies, cada cópia sai com as duas faces lado a lado. Cartas que já estavam no cache ganham o verso na atualização diária (cron) ou ao atualizar a análise.

## Segurança e observabilidade

- **CSP** (`lib/csp.ts`, aplicada em `proxy.ts` em toda página): a cada requisição um _nonce_ novo; o Next põe o nonce nos scripts dele e o layout no script do tema (`x-nonce`). Scripts só com nonce (`'strict-dynamic'` deixa rodar o que eles carregam: Vercel Analytics/Speed Insights e Contentsquare); sem `<object>`, sem `<base>` de fora, formulários só para o próprio site, página fora de `<iframe>` alheio (`frame-ancestors 'none'`) e conexões só por HTTPS. Estilos precisam de `'unsafe-inline'` (atributos `style`). Uma segunda política, **só relatada** (`Content-Security-Policy-Report-Only`), tem a lista exata de destinos de conexão e imagem e manda as violações para `/api/csp-report`, que escreve uma linha `[csp] …` no log da Vercel; quando o log estiver limpo, dá para passar essa lista para a política aplicada. O Zod roda em modo `jitless` no navegador (sem testar `new Function`, que a CSP bloqueia). Teste E2E em `e2e/seguranca.spec.ts`: páginas sem violação nenhuma.
- **Outros cabeçalhos** (`next.config.ts`): `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, HSTS de 2 anos e `Permissions-Policy` sem câmera, microfone, localização, pagamento e USB (a inclinação do celular das cartas holográficas continua liberada).
- **Sentry** (`instrumentation.ts`, `instrumentation-client.ts`, `lib/sentry-options.ts`): erros do navegador, do servidor e da renderização (`onRequestError`). Só liga com `NEXT_PUBLIC_SENTRY_DSN`; sem dados pessoais (`sendDefaultPii: false`, sem gravação de tela) e 10% de rastreamento de desempenho. Os eventos passam pelo próprio site (`/monitoring`, fora do `proxy.ts`), então a CSP não precisa liberar o Sentry e bloqueadores de anúncio não cortam o envio. Mapas de código só sobem com `SENTRY_AUTH_TOKEN`. Projeto no Sentry: `arcanakin/arcanakin-web` (DSN em `NEXT_PUBLIC_SENTRY_DSN` na Vercel, Production e Preview). O IP não é guardado (`beforeSend: withoutIp` manda `ip_address: null`; e o Sentry tem "Prevent Storing of IP Addresses" ligado em Settings → Security & Privacy). Nos previews, o envio pelo túnel leva o cookie de acesso da proteção da Vercel (`credentials: 'same-origin'`); sem ele, os eventos viravam um redirecionamento para o login da Vercel.
- **Municípios (10.3):** tabela `municipalities` (código IBGE, nome, UF, endereço e o centro de cada cidade), carregada pela migration `0034_municipios` a partir de `packages/db/data/municipios.csv`. Fonte: [`kelvins/municipios-brasileiros`](https://github.com/kelvins/municipios-brasileiros) (licença MIT, © 2016 Kelvin S. do Prado; texto em `packages/db/data/LICENSE-municipios.txt`). Para atualizar: trocar o CSV, gerar uma migration custom e rodar `scripts/municipios-sql.ts`.
- **Peso do Sentry no navegador (medido em 19/11/2026):** o SDK é cerca de 57 KB comprimidos dos 128 KB do JavaScript da página inicial. `bundleSizeOptimizations.excludeDebugStatements` (no `next.config.ts`, vale no Turbopack) tira as mensagens de debug (−3,6 KB). Desligar o rastreamento de desempenho no navegador (`excludeTracing`) tiraria mais 22 KB; **decidido manter** (o desempenho do lado do navegador continua no Sentry).
- **Medições de carregamento (19/11/2026), para não refazer:** o "JavaScript legado" que o Lighthouse aponta (14 KB) é o `polyfill-module` do próprio Next e pesa **0,6 KB** de verdade; não vale um desvio para tirá-lo. O CSS dentro da página (`experimental.inlineCss`) **piorou** a primeira pintura e o LCP no Lighthouse (HTML mais pesado, sem cache do CSS); fica desligado. O LCP de 3,9 s que o Lighthouse estima na página inicial é efeito da simulação dele: num rastro real com celular emulado (CPU 4× mais lenta, 4G lento), o LCP foi **0,9 s** (563 ms de resposta do servidor + 336 ms de renderização).
- **Sentry no app** (`apps/mobile/src/lib/sentry.ts`, `metro.config.js`, `Sentry.wrap` no `_layout.tsx`): mesmas regras do site — sem IP (`scrubEvent`), `sendDefaultPii: false`, sem gravação de tela, 10% de rastreamento — e navegação do Expo Router (`expoRouterIntegration`). Só liga com `EXPO_PUBLIC_SENTRY_DSN`. **Ligado (18/11/2026):** projeto React Native `arcanakin-app` no Sentry; o DSN (público por natureza: vai dentro do app) está em `EXPO_PUBLIC_SENTRY_DSN` no perfil `base` do `apps/mobile/eas.json`, então todo build do EAS já sai com ele. Para testar localmente (Expo Go ou build local), a mesma variável num `apps/mobile/.env.local` (fora do git). **Em dezembro, com os builds:** acrescentar o plugin `@sentry/react-native/expo` no `app.json` (com `organization: "arcanakin"` e `project: "arcanakin-app"`) e o `SENTRY_AUTH_TOKEN` no EAS (visibilidade "sensitive") para os mapas de código subirem; sem isso os erros chegam, mas com as linhas do código minificado.
- **Alertas (8.7)**: os crons (`/api/cron/reminders` e `/api/cron/scryfall`) rodam por `runCron` (`server/cron.ts`), dentro de um **monitor de cron do Sentry** (`lembretes-diarios` e `cache-scryfall`, criados sozinhos no primeiro check-in, com o mesmo horário do `vercel.json`). O monitor abre um problema no Sentry quando o cron **falha ou nem roda** no horário. Se falhar, o erro também vai para o Sentry (tag `cron`) e um **e-mail curto vai para `ADMIN_EMAILS`** (funciona mesmo sem nenhum alerta configurado). As regras de alerta de erros ficam no painel do Sentry (configuração do dono, uma vez): em **Alerts → Create Alert → Issues**, (1) "A new issue is created" → e-mail para você (erro novo, inclusive os dos monitores de cron); (2) "The issue is seen more than 50 times in 1 hour" → e-mail (pico de erros). Em **Settings → Notifications**, confirme que os alertas de "Crons" chegam por e-mail.
- **Vercel Speed Insights** (`<SpeedInsights />` no layout): métricas de desempenho reais (Core Web Vitals), sem cookies; precisa ser ligado no painel da Vercel.

## Serviços externos: cache, tempo máximo e limites

Tudo no plano grátis, sem serviço novo: o CDN da Vercel e o próprio Postgres (Neon).

- **Tempo máximo** (`core/external.ts`, `withTimeout`): toda chamada a serviço externo (Scryfall e Tagger 8 s, Commander Spellbook e importadores 10 s, Photon/Nominatim 5 s, PTAX 4 s, Resend 8 s) desiste a tempo e vira `upstream_error` (502), em vez de prender a função até o limite da Vercel.
- **CDN da Vercel** (`PUBLIC_CDN_CACHE` em `server/limits.ts`): respostas iguais para todos — autocompletar de cartas, carta pelo nome, edições de uma carta — saem com `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800`. A mesma busca vira uma chamada por dia para todo mundo e nem roda a função. São dados públicos do Scryfall, então servir do CDN sem checar a sessão não expõe nada.
- **Cache compartilhado no banco** (`external_cache`, `cachedExternal`): chave → JSON com validade, comum a todas as instâncias (a memória de cada função some no "cold start"). Usado para a PTAX (6 h), edições de uma carta (7 dias) e buscas de alternativas (1 dia). Vencido, o valor ainda serve de reserva se o serviço falhar. Funções do Tagger e combos do Spellbook já ficam guardados por carta e por lista do deck.
- **Limites de uso** (`rate_limits`, `consumeRateLimit`, janela fixa por pessoa): importar deck e atualizar pela origem (10 a cada 10 min), atualizar a análise (20 a cada 10 min) e buscas pequenas (120 por minuto). Acima disso, 429 com `Retry-After` e a mensagem `errors.rate_limited`. Também: entrar por convite (20 a cada 10 min, o que impede tentar códigos no chute), criar grupo e trocar convite (20 por hora, juntos) e o relatório de CSP, que não tem login (60 por minuto por endereço, guardado só como hash; corpo acima de 16 KB e excesso são descartados em silêncio).
- **Importadores** (Archidekt, Moxfield): o endereço é montado no servidor, sempre na API do serviço; redirecionamento é erro (`redirect: 'error'`) e a resposta tem tamanho máximo (`readJsonLimited`, 5 MB, conferido pelo `Content-Length` e durante a leitura).
- **Limpeza**: o cron diário do Scryfall apaga o cache vencido há mais de 30 dias e as janelas de limite com mais de um dia.
- As imagens das cartas continuam vindo direto do CDN do Scryfall (`cards.scryfall.io`), sem passar pelo nosso servidor.

## Atualização do cache de cartas (cron)

`/api/cron/scryfall` roda todo dia às 06:43 UTC (`vercel.json`, protegido por `CRON_SECRET`, como o cron de lembretes). Em vez do _bulk data_ do Scryfall (centenas de MB, pesado demais para uma função serverless), relê pelo `/cards/collection` só as cartas que estão em algum deck e não foram atualizadas nas últimas 20 h, das mais antigas para as mais novas, até 1 500 por execução (20 lotes de 75, 100 ms entre lotes). Assim preços, Game Changers, imagens e edições ficam em dia; cartas que sumiram do Scryfall são marcadas como verificadas para não repetir a consulta.

## Painel

`/painel` junta o que importa ao abrir o app: o **próximo encontro** em destaque (contagem regressiva, quem confirmou e a sua resposta), **os seus números** (posição, pontos, aproveitamento com anel, vitórias seguidas), a **forma** (últimos 10 resultados, `PlayerStats.recent`), o **pódio**, a **atividade do grupo** (partidas por mês nos últimos 6 meses, `gamesByMonth` no fuso do grupo, com tabela para leitores de tela, turno médio e duração média), os **melhores horários** (com "Marcar encontro") e os **comandantes em alta**.

## Nomes clicáveis

- **Jogadores**: `<PlayerLink>`/`<PlayerLinks>` levam a `/jogadores/:id` (o próprio vai para `/perfil`) em encontros, partidas, ranking, estatísticas, disponibilidade e painel. Em frases traduzidas, o nome entra por `t.rich` com uma tag (ex.: `<owner>{ownerName}</owner>`).
- **Cartas**: `<CardName>`/`<CardNames>` abrem o mesmo diálogo da carta do deck (`<CardDialog>`), buscando por nome em `GET /api/v1/cards/named?name=` (cache local; senão, Scryfall, e grava no cache). Usado na análise (funções, curva, nota, bracket, validação), na comparação, nas estatísticas, nas partidas e no painel. O diálogo é criado no primeiro clique e vai para o `<body>` por portal — um `<dialog>` dentro de um `<p>` quebra o HTML e a hidratação.

## Foil

Foil é contado por cópia, como as proxies: numa linha (carta + edição) podem conviver cópias foil e comuns (ex.: 1 Plains foil e 1 comum). No banco, cada grupo (comum, foil, proxy) é uma linha de `deck_cards`; o índice único inclui `is_foil` (migration `0014`). `DeckLine.foils` é quantas cópias reais são foil, e `DeckLine.foil` diz se todas as reais são (proxies não contam). No editor, com 1 cópia real aparece a caixa "Foil" (salva na hora); com mais de uma, "Cópias foil" (`PUT …/lines` com `foils`; `foil` booleano continua aceito). Mudar a quantidade sem mandar `foils` mantém as cópias foil que já eram (cópias novas entram comuns). Na coleção, foil e comum são versões diferentes; trocar o acabamento de cópias no deck move essas cópias entre as versões. A exportação separa as linhas (`1 Plains` e `1 Plains *F*`). Na grade, a carta com alguma cópia foil tem o brilho decorativo e o selo "✦ Foil" (todas) ou "✦ N foil" (parte).

## Navegação: "Voltar"

Toda página fora da navegação principal (deck, encontro, jogador, perfil, configurações, importar, imprimir, histórico) mostra "Voltar" no topo, pelo layout do app (`components/back-link.tsx`), então páginas novas ganham o botão sozinhas. Com página anterior no app, volta para ela (`router.back()`); entrando direto pelo link, vai para a página "mãe" (`/decks/x/imprimir` → `/decks/x`, `/jogadores/x` → `/grupo`, `/perfil` → `/painel`). É um link de verdade, então Ctrl/Cmd+clique abre a página mãe em outra aba.

## Resumo da noite (8.6)

- **Quando sai**: ao **finalizar** o encontro (`PATCH /api/v1/events/:id` com `status: finished`), ou ao registrar uma partida num encontro já finalizado. Sai **uma vez** (`events.recap_sent_at`, marcado antes do envio): reabrir e finalizar de novo não repete. Sem partida, nada.
- **Para quem**: quem jogou ou confirmou presença. E-mail (respeita quem desligou os avisos) com as partidas e o destaque da noite; push que abre o encontro no app.
- **Página pública** `/resumo/:id` (`db/services/recap.ts`, `getEventRecap`): para quem tem o link, feita para mandar no grupo do WhatsApp. Só título e data do encontro, **primeiros nomes** (com a inicial do sobrenome se dois se chamam igual), comandantes e placar — nada de local, foto, e-mail ou nome do grupo. A prévia do link usa `/og/resumo/:id` (quem mais venceu e a arte do comandante dele). Na página do encontro, "Resumo para compartilhar" aparece quando ele está finalizado e tem partida. Está na política de privacidade.

## Retrospectivas do mês e do ano (8.12, 17.1)

- **Mesma página para os dois** (`/retrospectiva/:grupo/:período`): o período é um mês (`AAAA-MM`) ou um ano (`AAAA`), calculado das partidas (`core/integration/monthly.ts`: `periodBounds`, `monthlyRecap`, `yearActivity`; `db/services/monthly.ts`: `getMonthlyRecap`). Só primeiros nomes, sem nome do grupo, local ou e-mail.
- **Acesso**: o código do período no endereço (`?k=`, HMAC por grupo e período em `server/monthly-link.ts`; o do mês não abre o ano) ou ser do grupo e estar logado. O app pede o endereço com o código (`GET /groups/:id/monthly-link?month=AAAA-MM|AAAA`) e abre no navegador.
- **Imagem para compartilhar** (`/retrospectiva/:grupo/:período/imagem?k=`): vertical (1080×1350) com os números, o destaque, o comandante e o duelo, no `ImageResponse`, com as mesmas regras de acesso e sem cache compartilhado.
- **De cada pessoa** (`/retrospectiva/pessoa/:id/:ano`, `core/integration/personal.ts`: `personalYearRecap`; `db/services/personal-recap.ts`): o ano da pessoa em **todos os grupos** dela (partidas, vitórias, deck e cores do ano, rival, melhor mês, sequência, decks montados). Abre para a própria pessoa logada ou com o código dela (`personalKey`, HMAC por pessoa e ano); o app pede o endereço em `GET /me/year-recap-link?year=`. Só a própria pessoa vê "Compartilhar"; imagem em `/imagem`, com as mesmas regras.
- **Quando aparece**: a do mês, todo dia 1 no sino; a do ano, de dezembro (o ano em andamento, "até agora") a janeiro no painel e no grupo (`recapYear`), e no sino em 1º de janeiro (o mesmo aviso `monthly`, com o ano no lugar do mês).

## Guias para decks pré-montados (17.3)

- **Páginas públicas e indexáveis** `/guias` (os decks de Commander dos últimos 24 meses) e `/guias/:deck` (o guia), no sitemap e no rodapé. O endereço é o nome do arquivo do MTGJSON em minúsculas (`klingonfury_trc`).
- **Dados**: a lista e as cartas de cada deck vêm do **MTGJSON** (`core/precons`: `fetchCommanderPrecons`, `fetchPrecon`; sem as edições de colecionador, que repetem as cartas); as cartas, do Scryfall (`fetchScryfallCollection`). Lista e guia ficam no `external_cache` por **1 dia** (`server/precon-guides.ts`), então um buscador abrindo todos os guias não passa de algumas consultas por deck por dia.
- **O guia** (`preconUpgradeGuide`, puro e testado): as funções da nota abaixo da meta do Commander (a maior falta primeiro); para cada uma, até 3 cartas baratas entre as 30 mais jogadas da função (a mesma busca das alternativas, `buildReplacementQuery`), no lugar das cartas sem função de ramp, compra, remoção ou varredura, das menos jogadas para as mais (terrenos e comandante nunca saem); no máximo 10 trocas. Preço em reais pela PTAX na hora de mostrar.

## Páginas públicas e o rodapé

- **Grupo de rotas `(publico)`** (`app/(publico)/layout.tsx`, não entra no endereço): ajuda, aprender, guias, lojas, metodologia, privacidade, retrospectivas e resumos. O layout põe o rodapé (`PublicFooter`: os links e o contato, fora do `<main>`), então **página pública nova vai dentro do grupo** e ganha o rodapé sozinha. Ficam fora as telas cheias e de fluxo (modo mesa, telão e mesa de torneio, entrar, cadastro, boas-vindas, prévia, convites) e a página inicial, que tem o próprio rodapé.

## Desafio do dia (17.6)

- **O que é**: uma pergunta por dia, a mesma para todo mundo (`core/learn/daily.ts`). Revezamento fixo (`dailyPool`, ordem embaralhada com semente fixa e intercalada) entre as situações de mesa da trilha (`CHALLENGES`), as que só existem no desafio do dia (`DAILY_CHALLENGES`, em `challenges-daily.ts`: fora da trilha, não mudam progresso nem conquistas) e perguntas do glossário: "O que faz X?", com a definição certa e três de outros termos do mesmo tipo. Só entram os termos cuja explicação não cita o próprio nome (nada de lacuna "…", que parecia texto cortado), e distrações que citam o termo perguntado ficam de fora, nos dois idiomas, para as respostas serem as mesmas em qualquer idioma. O dia é o local da pessoa (`localDateIn` no fuso dela); o item é `pool[dias desde 2026-01-01 mod tamanho]`, então conteúdo novo no revezamento muda os dias seguintes (o histórico guarda o `itemId`).
- **Resposta**: conferida no servidor. O navegador e o app recebem só os textos das respostas (`publicDailyQuestion`); `POST /me/daily` grava em `daily_answers` (uma por pessoa por dia; vale a primeira) e devolve as respostas comentadas.
- **Sequência e ranking**: sequência = dias seguidos com resposta, certa ou errada (se hoje ainda não respondeu, conta até ontem). Ranking do mês = acertos no mês entre a pessoa e quem divide grupo com ela; zera todo mês. Entra na exportação de dados e some com a conta.
- **Telas**: `/aprender/desafio-do-dia` (com login; a mesa usa `ChallengeArea`, com os nomes das cartas abrindo a carta), cartão no Painel e chamada em Aprender; no app, `aprender/desafio-do-dia`, `DailyCard` no Painel e o cartão em Aprender. API `GET /me/daily?locale=`, `POST /me/daily`.

## Regras da carta no modo mesa (17.10)

- `abilityParts` (`core/table/card-rules.ts`): o texto da carta linha por linha, sem lembrete entre parênteses; desencadeada ("Quando", "Sempre que", "No início…", "When", "Whenever", "At the beginning…") vira **condição → efeito** (corte na primeira vírgula); ativada ("custo: efeito", com o ":" fora de chaves e custo curto) vira **custo → efeito**; o resto é estática. Funciona no texto impresso em português e no Oracle; não traduz.
- `cardRules` (`server/card-rules.ts`) e `GET /api/v1/cards/rules?name=&locale=`: a carta (cache; senão, Scryfall), o texto em português de `card_translations` quando houver, `abilityParts`, palavras-chave (`glossaryKeywordsIn`) e as decisões oficiais (`fetchScryfallRulings`, em `cachedExternal` por 7 dias, com orçamento de 4 s: sem resposta, `rulings: null`).
- Telas: `CardRules` no menu do modo mesa (site, numa janela; app, como o Glossário), com os comandantes da mesa como atalho.

## Rating (ELO), só para análise

- **O que é**: `computeElo` (`core/ranking/elo.ts`), a variante E0 da proposta `docs/propostas/2026-12-09-ranking-equilibrado.md`: início 1500; numa partida de _n_, pares vencedor × perdedor (empate meio a meio, dois perdedores não disputam) com K 32 ÷ (_n_ − 1), as variações calculadas com as forças de antes da partida; só partidas de encontros em que jogaram 3+ pessoas (`eloGames`); todo o histórico do grupo, em ordem de data; "provisória" com menos de 5 partidas. A mesma conta vale para decks (contra os decks da mesa).
- **Só análise**: a ordem do ranking continua pelos pontos (`computeStandings`). A troca para a proposta D0 fica para quando o dono pedir.
- **Código**: `getGroupElo` (deck privado só para o dono) e `GET /api/v1/groups/:id/elo`; telas `EloSection` (Ranking do site, abaixo da tabela) e `EloCard` (Ranking do app), com a explicação à vista e "Como funciona". Calculado a cada visita (sem tabela): o grupo tem poucas centenas de partidas.

## Desempenho do deck (17.9)

- `deckPerformance` (`core/stats/deck-performance.ts`): vitórias, empates e a **chance esperada pelo tamanho das mesas** (média de 1 ÷ pessoas), turno médio e mais rápido das vitórias (com turno registrado), começando ou não (`games.first_player_id`), últimos resultados e confrontos por comandante dos oponentes: acima ou abaixo do esperado, com pelo menos 2 partidas.
- `getDeckPerformance` (`db/services/deck-performance.ts`): o deck precisa estar visível para quem vê (dono, público ou do grupo com grupo em comum; rascunho só o dono); só partidas dos grupos de quem vê; comandante de deck privado de outra pessoa fica de fora. API `GET /api/v1/decks/:id/performance`; telas `DeckPerformanceSection` (site) e `DeckPerformanceCard` (app), na página do deck quando há partidas.
- Falta: registrar mulligans na partida, para "vitórias por mulligan".

## Procuro / Tenho (17.5)

- **O que é**: o que cada pessoa procura vem **dos decks**, sem lista manual (a tabela `card_wants` da primeira versão foi removida na migração 0059). `deckNeeds`: nos decks publicados, as proxies; nos rascunhos, as proxies mais as cópias reais que não estão livres na coleção (básicos não contam). Por carta, falta o maior número entre os decks. Para cada uma aparece quem dos grupos tem **cópias livres** (na coleção, fora dos decks publicados, sem proxies). Do outro lado, "o grupo procura e você tem".
- **Privacidade**: coleção e rascunhos continuam privados. Um só interruptor, `user.share_wanted_cards` (desligado por padrão), vale para os dois lados: só de quem participa o grupo vê o que falta (só os nomes das cartas, não os decks) e as cópias livres. O interruptor entra na exportação de dados; a Política de Privacidade diz isso.
- **Código**: `db/services/wants.ts` (`deckNeeds`, `getWantsView`, `setWantSharing`); API `GET /me/wants`, `PUT /me/wants/sharing`. Telas: no site, `MissingCards` na página do deck (só o dono) e no fim da lista de Decks (resumo, com links para os decks), e `WantsPanel` na Coleção (participar e "o grupo procura e você tem"); no app, o mesmo (`MissingCards` no deck e na aba Decks, `WantsPanel` na Coleção).

## Metadados e prévias de link

- **Toda página** usa `server/seo.ts` (`pageMetadata`, `navMetadata`): título, descrição (`messages` → `meta.<seção>`), `canonical`, Open Graph e Twitter com imagem 1200×630. Só a home e a privacidade são indexáveis (`robots.ts`, `sitemap.ts`); o resto leva `noindex`.
- **Imagens** (`app/og/[...slug]`, `server/og`): `/og/s/<seção>` (título e descrição da seção; a home usa a frase da marca), `/og/deck/<id>` (deck **público**: nome, comandantes e arte do comandante ao lado, como na página do deck; os demais caem na imagem de deck) e `/og/convite/<código>` (nome do grupo e quantas pessoas). O visual segue a plataforma (tema claro dos tokens: fundo pergaminho, cartão claro com borda e faixa roxa, título em Fraunces, etiqueta dourada), independente da landing. Fonte Fraunces 600, símbolo e logotipo embutidos (`server/og/assets.ts`); cache de um dia na CDN.
- **Robôs de prévia** (WhatsApp, Telegram, Slack, Discord, buscadores…) não têm login: em vez do redirecionamento para a home, o `proxy.ts` reescreve a área logada para `/previa/...`, que mostra só o que é público — a prévia da seção, ou o deck se ele for público. Encontros, perfis e o resto nunca expõem dados do grupo. Pessoas sem login continuam indo para a home.

## Lista de decks: nota e bracket

Os cartões de deck (lista, perfil) e `GET /api/v1/decks` (app) trazem a nota e o bracket mínimo de cada deck, pela mesma conta da página do deck (`getDeckRatings`). As proxies ficam só na página do deck.

## Gravação de sessões (Hotjar/Contentsquare)

`components/session-insights.tsx` carrega a tag do Contentsquare (o Hotjar hoje faz parte dele) **só em produção** (`VERCEL_ENV=production`; `NEXT_PUBLIC_SESSION_INSIGHTS=off` desliga) e **só com consentimento** (cookie `ak_consent=accepted`). Previews, E2E e desenvolvimento não gravam nem mostram o aviso. Campos de formulário são mascarados pela ferramenta; o e-mail exibido leva `data-cs-mask`.

## Privacidade e LGPD

- **Aviso de cookies** (`consent-banner.tsx`): aparece enquanto não houver escolha, só quando a gravação de sessões está ligada (o Vercel Analytics não usa cookies). "Aceitar" e "Recusar" têm o mesmo peso. A escolha vale 6 meses (`lib/consent.ts`). Recusar apaga os cookies `_cs*`, e retirar o consentimento depois de aceitar recarrega a página sem a tag. O aviso não é modal: enquanto está na tela, a página reserva o espaço dele (`scroll-padding-bottom`) para o foco não ficar escondido (WCAG 2.4.11).
- **Política de Privacidade** (`/privacidade`, pública): texto em `app/(publico)/privacidade/content.ts`, nos dois idiomas. Mudou o que o app coleta, com quem compartilha ou por quanto tempo guarda? Atualize o texto e `PRIVACY_UPDATED`. Links no rodapé da página inicial e do app, no aviso de cookies, em Configurações e no app mobile. O e-mail de contato (página inicial e política) fica num lugar só, `lib/contact.ts` (`contato@arcanakin.com.br`). O "Voltar" da política volta para a página de onde a pessoa veio (`HistoryBackLink`); aberta direto, vai para o painel (com sessão) ou para a página inicial.
- **Direitos do titular em autoatendimento** (Configurações → Privacidade e dados; serviços em `packages/db/src/services/privacy.ts`):
  - `GET /api/v1/me/export`: JSON com perfil, logins (sem tokens), grupos, locais hospedados, disponibilidade, presenças, partidas e decks. Dados de outras pessoas ficam de fora.
  - `DELETE /api/v1/me` (`{ confirm: true }`): encerra a sessão e apaga login, sessões, decks, disponibilidade, presenças futuras e locais que a pessoa hospeda, e tira a pessoa dos grupos. O registro do usuário vira "Jogador removido" (sem e-mail real, foto, fuso ou idioma; `deleted_at` preenchido), para as partidas continuarem no histórico dos outros. Grupos de que era dona passam para o admin (ou membro) mais antigo, ou são apagados se ela estava sozinha. `GET /api/v1/me` mostra isso antes.
  - No app mobile, a exclusão é feita no próprio app (exigência das lojas); baixar os dados abre o site.

## Seções em pilha e fluxo de mana

- **Pilha de cartas** (`StackSections`, cálculo puro em `components/stack-layout.ts`, CSS `.stack-*` em `globals.css`): no deck, no painel, na disponibilidade, nos encontros (lista e detalhe), no ranking e no grupo, cada seção gruda um pouco abaixo da anterior ao rolar (`top` = base + posição × faixa; no máximo 4 faixas no celular e 5 no computador) e a próxima desliza por cima. Os filhos diretos (inclusive dentro de fragmentos `<>…</>`) viram cartas; cada um deve ser um cartão opaco (`card`), nunca um contêiner transparente, senão o conteúdo de trás aparece através dele. No ranking, as estatísticas viraram cartas separadas (o título "Estatísticas" fica na primeira).
  - `planStack` mede as seções: quem cabe na tela gruda (`data-stack="sticky"`); quem não cabe rola normal (`flow`), forma um grupo só dela e a seção seguinte começa uma pilha nova.
  - A cada quadro da rolagem (`requestAnimationFrame`), `stackFrame` calcula: o **empurrão** (quando a primeira seção do grupo seguinte passa do ponto em que grudaria, o grupo inteiro sobe junto, como no fim de um contêiner sticky — por isso uma seção alta nunca passa por cima das faixas; no fim da pilha, quando o contêiner começa a soltar as seções, o grupo sobe junto com a que mais subiu), o **corte** (`clip-path` exatamente onde começa a seção da frente, com os cantos de baixo retos: os vãos nunca mostram o conteúdo de seções mais ao fundo) e o **esmaecimento** (camada da cor do fundo, até 40%, a partir da metade coberta, com um leve recuo de escala).
  - Sem JavaScript, as seções ficam uma embaixo da outra. Foco de teclado escondido atrás da seção seguinte faz a página rolar só o necessário para revelá-lo (`focusin` com `:focus-visible`, WCAG 2.4.11), sem tirar a seção do lugar na pilha (antes ela vinha para a frente e ficava por cima das outras ao rolar); na impressão a pilha some. Para usar em outra página, envolva as seções em `<StackSections>`.
- **No app** (`components/stack.tsx`): `StackScrollView` + `StackSection`, com `translateY`/`opacity` no thread nativo e as mesmas regras (seção alta não gruda e leva a pilha anterior; a coberta esmaece e o conteúdo dela some, ficando o título). Com "reduzir movimento", rola normal.
- **Fluxo de mana** (`ManaFlow` no layout do site; `Aura` no app, no painel, em Encontros e no deck): um véu de luz que desce a página inteira em curvas (de um lado ao outro a cada ~1,5 tela), girando em torno do próprio eixo; onde fica de lado, a luz se concentra e acende (como as dobras de uma aurora), com filamentos, bordas acesas, brilho em volta e partículas que sobem. É o shader `@boramarcar/tokens/aura-shader` (ver "Sistema arcano"): no site, em WebGL2 puro (`components/aura/aura-gl.tsx`, ~4 KB, carregado depois da página), num `<canvas>` do tamanho da janela, parado (`position: fixed`), com a faixa em coordenadas da página acompanhando a rolagem; no app, no Skia. Anima a ~30 quadros por segundo, pausa com a aba escondida (ou a tela fora de foco, no app) e fica parado com "reduzir movimento". **Sem placa de vídeo** (`lib/gpu.ts`: SwiftShader, llvmpipe… como no CI) ou com economia de dados, o site usa a versão antiga em canvas 2D (fios finos); `?aura=classica` e `?aura=gl` forçam uma ou outra.
  - **Cores** (`@boramarcar/tokens/flow`, testadas): padrão = o espectro holográfico da referência; **deck** = cores da identidade no peso dos símbolos de mana (`deckFlow`); **coleção** = proporção da identidade de cor das cópias (`collectionFlow`); **perfil** (`/perfil` e `/jogadores/:id`) = ouro líquido (`GOLD_FLOW`). A página escolhe com `<ManaFlowColors stops={…} />`; sem ela, o padrão. Cada cor de mana vira um pequeno degradê de tons (`MANA_TONES`), para ter profundidade mesmo num deck de uma cor.
  - Decorativo (`aria-hidden`, sem toque), atrás do conteúdo (`z-index: -1` dentro do contêiner `isolate`), fora da impressão. O contêiner usa `overflow-x: clip`, porque `hidden` quebraria o `sticky` da pilha.

## Sistema arcano (efeitos)

Efeitos com estética de magia, **iguais no site e no app** (Fase 16 do roadmap). Peças comuns:

- **Shaders escritos uma vez** em `packages/tokens` (`shader-kit` com a paleta e o ruído; `aura-shader`, `orb-shader`, `portal-shader`): o núcleo usa a sintaxe comum ao GLSL e ao SkSL (tipos `float2/3/4`, sem texturas nem diretivas); cada lado só embrulha a entrada (pixels lógicos, origem no alto) e a saída. No site, WebGL2 puro (`lib/webgl.ts`); no app, `@shopify/react-native-skia` (`RuntimeEffect`) com `react-native-reanimated` para o relógio. A paleta é uma lista de até 12 paradas (`paletteStops`). **Todo shader é compilado e desenhado num teste com o CanvasKit** (o mesmo Skia do app, em WebAssembly), para erro de SkSL não chegar ao celular.
- **GPU** (`lib/gpu.ts`, site): efeitos em WebGL só com placa de vídeo de verdade; sem ela, a versão leve (aura em canvas 2D, orbe em CSS) ou nada (portal). Nos testes de navegador, `launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }` usa a GPU do Mac para capturas fiéis.
- **Orbe de mana** (`ManaOrb`, site e app): bola de cristal com uma nebulosa nas cores da paleta, com quatro estados (`ORB_STATES`: ocioso, trabalhando, pronto, erro) e os tempos em `ORB_MOTION` (troca em 450 ms; clarão de 90 + 900 ms; `orbApproach`/`orbFlash`). Nas esperas (carregamento de tela no app, Bracket Arcana, leitor de cartas, janela da carta, análise do deck) e no cabeçalho das conquistas novas. Num botão, fica no lugar do ícone e volta a ele 1,5 s depois do resultado. **Na marca** (`BrandOrb`/`BrandMark`), ao lado do logotipo, tem as cores da aura que está na tela (`followAura`: a faixa `orbAuraHue` da paleta, pelo relógio comum da aura, `lib/aura-clock.ts`, e pela rolagem no site; a paleta da página entra aos poucos, `evenPaletteStops`/`mixShaderStops`, em `ORB_HUE_EASE`), e canaliza com a atividade de mais de 250 ms: no site, `useActivity` (ações na API e troca de página, a mesma da barra do topo); no app, os pedidos à API em andamento (`lib/activity.ts`, `fetch` contado no cliente).
- **Orbe flutuante** (`FloatingOrb`, site, área logada): quando o cabeçalho sai da tela (por `IntersectionObserver`, id em `floating-orb-ids.ts`), o orbe da marca aparece no canto inferior direito, com 80px, sem fundo nem borda (só uma sombra na forma dele), e abre um painel com a navegação principal, os links do rodapé (`footerLinkList`) e "Voltar ao topo". Continua no fim da página: o rodapé tem `pb-28`, o respiro do tamanho do orbe, para ele não cobrir os links. Fica `inert` quando escondido, abaixo das janelas (`z-30`) e some na impressão.
- **Foil por raridade** (`foil` nos tokens; `ACHIEVEMENT_RARITY` no core): aro iridescente (incomum prata, rara ouro, mítica laranja e vermelho com brilho) nos selos de conquista e no comandante. No site, `foilProps` põe `[data-foil]` e as cores no próprio elemento (pseudo-elemento com máscara; a luz é a das cartas holográficas, `HoloEffects`); no app, `Foil` desenha o aro no Skia.
- **Gravuras arcanas** (`sigils` nos tokens): a geometria (círculos e linhas num quadrado de 120, com o comprimento de cada traço) é a mesma no site (SVG, `Sigil`) e no app (`react-native-svg`); cada traço se desenha uma vez ao aparecer. Os estados vazios escolhem a do assunto (`EmptyState sigil=…`).
- **Portal** (modo mesa): o pedido fica guardado até a camada desenhar (`firePortal`/`PortalLayer`; no site, a camada fica dentro do tabuleiro), porque o "Começar" dispara antes de o tabuleiro montar. O relógio começa no primeiro quadro (a tela cheia segura os quadros na transição). Na vitória, o menu de encerrar abre depois do pico (`PORTAL_PEAK_MS`).
- Tudo é decorativo (escondido do leitor de tela, sem tomar toques) e fica parado ou some com "reduzir movimento". As decisões de acessibilidade de cada peça estão em `docs/acessibilidade/2026-12-10-*`.

## Coleção

- **Dados** (`collection_cards`): uma linha por pessoa, carta, impressão e acabamento (foil), com a quantidade. Proxies nunca entram.
- **Decks só acrescentam** (`syncCollectionFromDecks`, chamada em toda mudança de deck): para cada carta, impressão e acabamento, a coleção fica com pelo menos a soma das cópias não proxy em todos os decks da pessoa (fora o maybeboard). Tirar uma carta de um deck não tira da coleção. A migration `0013_colecao` fez a carga inicial com a mesma regra.
- **Trocar a versão é mover, não somar**: trocar a edição (ou o acabamento) no deck tira as cópias da versão antiga da coleção (`takeFromCollection`); trocar na coleção (`PATCH /api/v1/collection/:id` com `scryfallId`/`foil` e `copies`) leva junto as cópias dos decks que não cabem mais na versão antiga (`moveDeckCopies`). Sem isso, a sincronia com os decks (que só acrescenta) traria a versão antiga de volta, como se fossem cartas novas.
- **Cache de cartas**: ganhou ilustrador, data de lançamento da impressão, raridade e preço foil (`artist`, `released_at`, `rarity`, `price_usd_foil`). O cron do Scryfall também atualiza as cartas que só estão em coleções.
- **Tela** (`/colecao`): a coleção vem inteira do servidor e é filtrada e ordenada no navegador (`packages/core/src/collection`): cor (identidade), valor de mana, tipo, edição, ano, ilustrador, raridade, foil e "em deck". Galeria densa (120 por vez, imagens com carregamento preguiçoso) ou tabela. O diálogo da carta mostra os decks que a usam e edita cópias, foil e impressão. O valor total usa o preço foil para cópias foil e a cotação PTAX para R$.
- **Importar lista** (`POST /api/v1/collection/import`): `parseCollectionList` (core) lê planilha CSV com cabeçalho (colunas reconhecidas pelo nome, em português ou inglês: quantidade, nome, edição, número, foil, id do Scryfall; separador vírgula, ponto e vírgula ou tab; aspas) ou texto no formato da importação de deck; proxies e fichas ficam de fora e linhas repetidas somam. `server/collection-import.ts` resolve as cartas como a importação de deck (`resolveListNames`: cache, nomes em português, Scryfall em lote) e `addCollectionCards` grava tudo numa transação. Até `MAX_COLLECTION_IMPORT_LINES` (1.000) linhas diferentes; limite `import` (10 em 10 min). O arquivo é lido no navegador (até 2 MB) e vai como texto.
- **API**: `GET/POST /api/v1/collection`, `PATCH/DELETE /api/v1/collection/:id`.

## Marca e design tokens (ArcanaKin)

`packages/tokens` é a fonte única das cores e do logotipo, sem dependências e num arquivo só (o script que gera o CSS roda direto no Node):

1. **Paleta** (`palette`): as seis cores do design, conferidas contra `palette.json` num teste — Arcano `#3B0D6B` (primária), Éter `#7C3AED` (secundária, ações), Dourado `#F6B944` e Mana `#14B8A6` (destaques), Noite `#0B0716` (fundo escuro) e Pergaminho `#F4EBDB` (fundo claro).
2. **Escalas** (`scales`): `brand` (600 = Éter, 900 = Arcano), `ink` (neutros do Pergaminho, 100, à Noite, 950, interpolados em OKLab), `gold` (400 = Dourado) e `teal` (500 = Mana). Viram classes do Tailwind (`bg-ink-200`, `text-gold-800`…).
3. **Cores por função** (`themes.light`/`themes.dark`): `canvas`, `surface`, `surfaceMuted`, `fg`, `fgMuted`, `line`, `lineStrong`, `primary`, `primaryHover`, `onPrimary`, `link`, `focus`, `accent`, `onAccent`, `accentText`, `manaText`, `success`, `danger`. No site são variáveis CSS (`--ak-*`) que trocam com o tema e viram classes (`bg-canvas`, `text-fg-muted`, `outline-focus`…); no app, `useColors()`.

Os testes verificam contraste AA (texto ≥ 4,5:1, bordas de campo e foco ≥ 3:1) em todos os pares usados nos dois temas, e que o `tokens.css` gerado está atualizado. E-mails usam o tema claro dos tokens; o QR do convite, a Noite.

**Símbolo** (escudo com o "A", `apps/web/public/brand/simbolo.svg`): favicon em SVG (`app/icon.svg`, Dourado com contorno Noite fino, legível em abas claras e escuras — o Chrome não segue o tema do sistema no favicon, então um favicon que troca de cor sumia no tema escuro do navegador), ícone do iPhone (`app/apple-icon.png`), ícones do PWA (`public/icons/`, com versão _maskable_), imagem de compartilhamento (`app/opengraph-image.png` + texto alternativo) e, no app, ícone, ícone adaptativo do Android (frente, fundo e monocromático) e abertura (`expo-splash-screen`, fundo Noite). Tudo gerado por `node apps/web/scripts/brand-icons.mjs` (Chromium do Playwright): trocou o símbolo, rode de novo. O manifesto do PWA (`app/manifest.ts`) abre o painel em tela cheia; ainda sem modo offline.

## Cartas holográficas e transições entre telas

- **Holo** (`.holo` em `globals.css`, `HoloEffects` montado uma vez no layout do app, `HoloLayers` dentro da carta): a carta inclina em 3D e um reflexo segue a luz; nas **foil**, uma camada holográfica (degradê arco-íris com `color-dodge`) muda de cor com o ângulo. Com mouse, segue o ponteiro sobre a carta; **no celular (sem hover), segue a inclinação do aparelho** (`deviceorientation`, com a posição inicial de quem segura como referência e correção de retrato/paisagem; no iPhone a permissão é pedida no primeiro toque numa carta), só nas cartas à vista (`IntersectionObserver`). Na grade (deck e coleção), só as foil; no diálogo, toda carta inclina e a foil brilha. Com "reduzir movimento", nada é ligado. Implementação nossa, inspirada na técnica do pokemon-cards-css (GPL), sem código de lá.
- **View Transitions** (`<ViewTransition>` do React 19.3, sem configuração no Next 16): ao abrir um deck pela lista, a arte "vira" a carta do comandante no topo (`name="deck-<id>"`, `share="morph"`); ao mudar de seção pelo menu (`transitionTypes={['nav-section']}`), o conteúdo esmaece; ao entrar num deck (`nav-forward`) ou voltar (`nav-back`), desliza 40 px. O cabeçalho fica parado. Curtas (≤ 400 ms), cliques passam para a página durante a transição, e com "reduzir movimento" a troca é instantânea. Sem suporte no navegador, nada muda.
- **Virar a carta** (`card-flip.ts`): nas cartas de duas faces, "Virar" na grade, na carta do comandante no topo do deck (`deck-hero-card.tsx`) e "Frente"/"Verso" no diálogo animam o giro (a carta vem um pouco para a frente, gira, troca de face no meio e volta ao tamanho; ~300 ms, Web Animations). A outra face é pré-carregada para não piscar vazia; com "reduzir movimento", só troca.
- **Zoom da carta** (`card-zoom.ts`, em todo `CardDialog`: deck, coleção e nomes de carta): a imagem de quem abriu cresce até a imagem do diálogo e volta ao fechar (botão, Esc ou clique no fundo), com a mesma classe `morph` da arte do deck (`document.startViewTransition`). Quem abriu sem imagem (ex.: um nome no texto) só abre o diálogo.
- **Diálogos**: com um `<dialog>` modal aberto, a página de trás não rola (`html:has(dialog:modal)`). No celular, o diálogo da carta é uma coluna com a carta no topo (altura limitada); a partir de `sm`, duas colunas.

## Identidade visual (títulos, arte, gráficos e estados vazios)

- **Títulos** em Fraunces (variável, serifada como o logotipo), arquivo local em `apps/web/src/fonts` (subconjunto latino, licença SIL OFL 1.1) carregado com `next/font/local` como `--font-display` (classe `font-display`; `page-title` e `section-title` já usam). O texto corrido continua na fonte do sistema.
- **Arte das cartas no topo**: o painel usa a arte do comandante em alta no grupo; o encontro, a do deck de quem venceu a última partida (ou de quem jogou). A arte entra como fundo tingido (`mix-blend-luminosity` sobre o roxo da marca) sob uma camada `bg-arcano/80`, que garante o contraste do texto com qualquer arte (≥ 7:1 no pior caso, arte branca). É `background-image` (sem ícone de imagem quebrada se a arte falhar).
- **"Os seus números"**: rótulo em versalete, número grande em Fraunces e o ícone grande e apagado no canto (textura), no lugar do quadradinho lilás.
- **Gráficos nas cores do deck** (`.deck-bar`): a curva de mana, os componentes da nota e as chances da mão inicial usam as cores da identidade do deck (`deckBarBackground`/`MANA_BAR_COLORS` em `@boramarcar/tokens/flow`, contraste ≥ 3:1 com a superfície nos dois temas, testado). Uma cor = a cor; duas = degradê das duas; **três ou mais = dourado** (`GOLD_BAR`: degradê metálico da escala `gold`, com contorno `gold-700` de 1 px no tema claro para o contraste, `deckBarEdge`), porque faixas de muitas cores numa barra fina ficavam ilegíveis. A página do deck define `--deck-bar-light`/`--deck-bar-dark`; fora dela, a cor da marca. Os números continuam em texto.
- **Pódio** (painel): ouro, prata e bronze em degradê metálico, coroa no 1º e um reflexo que passa devagar (parado com "reduzir movimento").
- **Estados vazios** (`EmptyState`): os cinco símbolos de mana (decorativos) sobre um brilho suave, com o texto de sempre.

## Tema claro/escuro

Por padrão segue o sistema (`prefers-color-scheme`). Em Configurações a pessoa pode fixar Claro ou Escuro: a escolha fica no `localStorage` (`bm-theme`) e vira `data-theme` no `<html>`, aplicado por um script inline antes da pintura. A variante `dark:` do Tailwind (`@custom-variant` em `globals.css`) vale com `data-theme="dark"` ou com o sistema escuro quando não há `data-theme="light"`.

## Histórico de encontros

`/eventos/historico` lista os encontros passados do grupo, 20 por página, com busca no título e no local, filtro por situação e por jogador (presença confirmada ou partida jogada), número de partidas, presenças e vencedores (`searchEventHistory`). Os filtros ficam na URL (`?q=&situacao=&jogador=&pagina=`), então dá para compartilhar uma busca.

## Folha de proxies (PDF)

> **Aberto a quem pode ver o deck** (desde 25/11/2026; antes ficava atrás de uma flag e só para admin). O PDF do servidor tem limite de uso (`proxies`: 20 por hora por pessoa), porque baixa as imagens de todas as cartas. Proxies servem para testar e jogar em casa, não para vender.

`core/decks/proxies` calcula a grade (3×3 cartas de 63×88 mm centralizadas em A4 ou Carta) e a lista de cópias a imprimir; `server/proxy-sheet.ts` monta o PDF com `pdf-lib`, baixando as imagens "large" do Scryfall (no máximo 6 por vez, uma vez por carta) e desenhando marcas de corte. Carta sem imagem vira um retângulo com o nome. O PDF do servidor depende de o servidor conseguir baixar as imagens do Scryfall (com `User-Agent`/`Accept` próprios, caindo para o tamanho `normal`; o header `X-Missing-Images` informa quantas faltaram). Por isso o caminho principal é a página `/decks/:id/imprimir`: o próprio navegador carrega as imagens e o usuário imprime ou salva como PDF, com CSS em milímetros e `@page` sem margens.

## Símbolos de mana

`components/mana.tsx` converte custos do Scryfall (`{2}{G}{W/U}{G/P}`) em glifos do [Mana Font](https://mana.andrewgioia.com) (SIL OFL 1.1, CSS MIT; símbolos © Wizards of the Coast), servido localmente (`public/fonts/mana.woff2`, sem dependência de CDN). O CSS é um subconjunto (cores, números 0–20, X/Y/Z, híbridos, phyrexianos, neve, virar) com seletores sempre prefixados por `.ms` para não colidir com o Tailwind.

## App mobile

`apps/mobile` é um app Expo (SDK 58) com Expo Router (`src/app`): uma pilha raiz com `Stack.Protected` separa a tela de entrada das abas (Encontros, Ranking, Decks, Conta) e do detalhe do encontro. Ele não acessa o banco: fala só com a API v1 pelo `@boramarcar/api-client`, que valida as respostas com Zod (datas viram `Date`) e transforma erros em `ApiError` com o código do domínio (`network_error` quando não há conexão).

**Login**: o servidor usa o plugin `expo()` do Better Auth e confia em `arcanakin://` (o esquema anterior, `boramarcar://`, saiu: outro app poderia registrá-lo e receber a sessão); o Expo Go (`exp://`) é aceito em desenvolvimento e, em produção, só com `EXPO_GO_LOGIN=lan` (ligue só enquanto testa: alguém na mesma rede poderia receber a sessão) e só em IPs de rede local (`server/trusted-origins.ts`): um `exp://` público, de túnel, poderia levar a sessão para outro projeto. No app, `expoClient` guarda o cookie da sessão no SecureStore; o cliente da API manda esse cookie no cabeçalho `Cookie` com `credentials: 'omit'`. As rotas da API não mudaram: `getSession` lê o cookie do cabeçalho como no site.

**Telas de escrita**: "Marcar encontro" (`encontros/novo`: título, dia, início, término opcional e local; os horários são convertidos com `localRangeToUtc`/`zonedLocalToUtc` do core no fuso do aparelho) e "Registrar partida" (`partida/[eventId]`: formulário sem contador de vida, com os jogadores e decks de `GET /events/:id/table`). O formulário de partida é montado e validado por `buildSimpleGame` (`core/games/form.ts`), que aplica as mesmas regras do servidor (`validateGame`) antes do envio; partidas em times ficam no site. As listas e o detalhe do encontro recarregam ao voltar a ter o foco (`useRefreshOnFocus`), então a partida ou o encontro novos aparecem sem puxar para atualizar.

**Grupo ativo**: no site é um cookie; no app fica no SecureStore do aparelho (`GroupProvider`).

**Gráficos**: `@shopify/react-native-skia` e `react-native-reanimated` (com `react-native-worklets`), nas versões do SDK, desenham a aura, o orbe, o foil e o portal com os mesmos shaders do site (ver "Sistema arcano"). Vêm no Expo Go; o app instalado precisa de um build novo (EAS) quando bibliotecas nativas entram, e o app não usa atualização remota (OTA).

**Monorepo**: pnpm com instalação isolada (suportada pelo Expo desde o SDK 54); o Metro não precisa de configuração própria. A CI roda `expo export` para Android e iOS para garantir que o empacotamento funciona.

## Autenticação

Better Auth com o provedor Google **e e-mail e senha**, e adaptador Drizzle.

- **E-mail e senha** (`emailAndPassword`): senha de 8 a 128 caracteres, guardada como hash (scrypt do Better Auth) em `account.password` (`providerId = credential`). O e-mail precisa ser **confirmado antes de entrar** (`requireEmailVerification`): o link (24 h) sai no cadastro e de novo a cada tentativa de entrar sem confirmar; confirmar já entra (`autoSignInAfterVerification`). "Esqueci a senha" manda um link de 1 h (`/redefinir-senha`) e redefinir derruba as outras sessões. Os e-mails (`server/auth-emails.ts`, Resend) saem sem `await` e com a mesma resposta exista ou não a conta.
- **Telas**: `/entrar` (Google ou e-mail; `?para=` volta para a página pedida — só caminhos internos, `lib/safe-callback.ts`), `/cadastro`, `/esqueci-senha` e `/redefinir-senha`. Sem login, a área logada leva para `/entrar?para=…` (antes ia para a home). No app, a tela de entrada tem o mesmo formulário; "Esqueci a senha" abre o site.

Sessões ficam no Postgres; o cookie é cacheado por 5 minutos (`cookieCache`) para evitar uma consulta por requisição. `proxy.ts` (antigo `middleware.ts` no Next 16) só verifica a presença do cookie; a validação real acontece nas páginas (`requireUser`) e na API (`authed`).

**Escopos e foto do Google.** O login pede só `openid`, `email` e `profile` (`GOOGLE_SIGN_IN_OPTIONS`, com `disableDefaultScope`), sem Gmail, Drive ou outros. A foto do avatar é a claim `picture` do OpenID Connect:

- **Usuário novo**: o Better Auth grava `picture` em `user.image` ao criar o usuário.
- **Logins seguintes**: o Better Auth não atualiza o perfil por padrão (`overrideUserInfoOnSignIn` é `false`, e ligá-lo também sobrescreveria nome e e-mail). Por isso, os hooks `databaseHooks.account.create/update.after` — que rodam a cada login, quando a conta recebe o ID token novo — chamam `syncGoogleProfileImage` (`server/google-picture.ts`): lê só a claim `picture` do ID token e grava em `user.image` quando é uma URL `https` válida e diferente da atual. Sem foto (ou com foto inválida), a imagem existente fica como está — nunca vira `null` ou vazio. Uma falha aqui nunca impede o login.
- O ID token vem direto do endpoint de token do Google, por HTTPS e com o client secret, e já foi aceito pelo Better Auth no login.
- A URL da foto pode mudar e nunca identifica o usuário: quem identifica é o `sub` (em `account.accountId`).
- **Avatar**: `<AvatarImage>` mostra a foto com `referrerPolicy="no-referrer"` (o servidor de fotos do Google pode recusar pedidos com referrer) e volta para as iniciais se não houver foto ou se a URL falhar. As fotos são `unoptimized` (vão direto do Google para o navegador); `lh3.googleusercontent.com` está em `images.remotePatterns` caso a otimização seja ligada. A sessão fica em cache por até 5 minutos, então uma foto nova pode levar esse tempo para aparecer.

### Login nos previews da Vercel

O Google só aceita endereços de retorno exatos, e cada preview tem um endereço diferente. Por isso, na Vercel (produção e preview), o Better Auth usa o plugin **OAuth proxy**:

1. No preview, "Entrar com Google" sai com o retorno apontando para **produção** (`https://www.arcanakin.com.br/api/auth/callback/google`, já cadastrado no Google).
2. Produção recebe o retorno do Google e manda o perfil **cifrado** (vale 60 s) de volta para o preview (`/api/auth/callback/google/oauth-proxy`).
3. O preview cria a sessão no próprio domínio.

- **Configuração** (`server/trusted-origins.ts`): produção e preview aceitam só os endereços dos previews deste projeto nesta conta (`https://boramarcar-*-fernandolobaos-projects.vercel.app`). O `*` desse padrão aceita hífens, e uma equipe de outra pessoa com nome terminado em `-fernandolobaos-projects` passaria nele. Por isso `server/auth-guard.ts`, na rota `/api/auth/*`, recusa (403) pedidos e redirecionamentos para qualquer `*.vercel.app` que não seja o **endereço de deploy** (`boramarcar-<9 letras ou números>-fernandolobaos-projects.vercel.app`). **Teste o login nos previews por esse endereço** (o de "Visit Preview" na Vercel, ou o do deploy), não pelo do branch (`boramarcar-git-…`). Em desenvolvimento (localhost) o plugin fica desligado.
- **Variáveis:** preview e produção usam o mesmo `BETTER_AUTH_SECRET`, ou o mesmo `OAUTH_PROXY_SECRET` (opcional, para não depender do segredo principal). `BETTER_AUTH_URL` fica vazio no preview, e o endereço vem da Vercel.
- **Banco:** cada preview tem o próprio branch no Neon (integração Neon ↔ Vercel), com `MIGRATE_ON_BUILD=1` só em Preview. Sem `RESEND_API_KEY` no preview, nenhum e-mail real sai de lá. Ao fechar ou mergear o PR, o workflow `neon-cleanup.yml` apaga o branch `preview/<branch>` no Neon (o Neon sozinho só apaga quando o último deploy de preview some da Vercel, e o plano grátis tem limite de branches); precisa do secret `NEON_API_KEY` e da variável `NEON_PROJECT_ID` no GitHub.

## Internacionalização

next-intl sem prefixo de idioma na URL. O idioma vem do cookie `NEXT_LOCALE`; sem ele, do idioma salvo no perfil de quem entrou (`user.locale`, lido em `i18n/request.ts`) e, por último, do `Accept-Language`; padrão `pt-BR`. Num navegador novo ou no endereço de um preview (que não tem o cookie de produção), a página vem no idioma salvo, não no do navegador, e `LocaleSync` grava o cookie. Com cookie, ele manda (é a escolha feita naquele navegador). As mensagens são tipadas a partir de `messages/pt-BR.json` e um teste garante que `en.json` tem as mesmas chaves. Cada usuário tem um fuso (`user.time_zone`), detectado no navegador no primeiro acesso e editável em /perfil; ele é espelhado no cookie `bm_tz`, lido pelo next-intl a cada requisição. Os horários digitados em `datetime-local` são convertidos para UTC no fuso do usuário (`zonedLocalToUtc` em `core/time`). Sem preferência, o padrão é `America/Sao_Paulo`.

## Feature flags e leitura de cartas pela câmera

- **Flags** (Vercel Flags, Flags SDK com `vercelAdapter`): declaradas em `apps/web/src/flags.ts` e
  avaliadas no servidor. O `identify` manda para as regras só o **id da pessoa** e o **grupo ativo**
  (id e nome), sem e-mail. Flags Explorer em `/.well-known/vercel/flags`. Fora da Vercel (dev, testes,
  E2E) cada flag tem uma variável de ambiente (ver `server/features.ts`).
- **`card-scanner`** (leitura pela câmera): desligada por padrão; no painel da Vercel, a regra libera
  os grupos da lista ("group.name é um destes: …"). Fora da Vercel: `FLAG_CARD_SCANNER_GROUPS`
  (nomes separados por vírgula; `*` libera todos). Sem a flag, o botão não aparece e
  `POST /api/v1/cards/scan` responde 404.
- **Como lê:** a câmera e o leitor de texto (Tesseract.js, WebAssembly, arquivos servidos de
  `public/ocr`, copiados da versão instalada por `node apps/web/scripts/ocr-assets.mjs`: rode ao
  atualizar o tesseract.js) rodam **no aparelho**; a imagem nunca sai do celular. Só o texto lido vai para
  `POST /api/v1/cards/scan`, que interpreta (`core/decks/scan.ts`: nomes, edição, número e língua) e
  acha a carta no Scryfall nesta ordem: edição + número conferidos com o nome lido; nome aproximado
  (com semelhança mínima); nome impresso em português; e, por último, edição + número sem conferir.
  Limite `scan` (40 por minuto por pessoa). A pessoa confere cada carta (edição, foil) antes de
  adicionar à coleção ou ao deck.
- Para o WebAssembly, a CSP tem `'wasm-unsafe-eval'` (só compilar WASM, sem `eval`); a câmera é
  liberada só para o próprio site (`Permissions-Policy: camera=(self)`).

## Registro de atividade (Admin → Atividade)

- Tabela `activity_log`: uma linha por **pessoa × ação × alvo × hora** (`bucket`, hora cheia UTC), com a
  contagem. `recordActivity` faz um `INSERT … ON CONFLICT DO UPDATE count = count + n` (um comando só).
- Gravado **depois da resposta** (`track()` em `server/activity.ts`, via `runAfterResponse`): nunca
  atrasa quem usa, e falha só vai para o log. Só registra depois de a ação dar certo.
- Ações (`ACTIVITY_KINDS` em `core/activity`): entrar (site ou app, pelo navegador da sessão, que não é
  guardado), decks (criar, importar, editar, publicar, apagar), coleção (adicionar com a quantidade,
  remover), disponibilidade, encontro, presença, partida, grupo (criar, entrar). Ação nova = um tipo
  novo e uma chamada `track()` na rota.
- Retenção de 90 dias (`purgeActivity` no cron diário de limpeza). LGPD: sai na exportação e é apagado
  com a conta; sem IP e sem conteúdo (só o nome do deck); só admins veem.
- Custo: ~5 linhas por pessoa ativa por dia; índices por `last_at` e `group_id`.
