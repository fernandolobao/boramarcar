# Acessibilidade

**Meta:** WCAG 2.2 nível AA em toda a interface, nos temas claro e escuro, em desktop e mobile.
As regras de trabalho estão no [CLAUDE.md](../CLAUDE.md#acessibilidade-e-usabilidade-obrigatório).

> **A partir de 02/12/2026, as notas de cada mudança ficam em [docs/acessibilidade/](acessibilidade/),
> um arquivo por mudança** (`AAAA-MM-DD-assunto.md`). Abaixo, as regras gerais e o histórico anterior.

## Como é garantida

| Camada      | Ferramenta                                                                                                 | Onde                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Lint        | `eslint-plugin-jsx-a11y` (strict, como erro)                                                               | `pnpm lint` / CI                          |
| Componentes | axe-core em jsdom (todos os componentes interativos)                                                       | `apps/web/src/components/a11y.test.tsx`   |
| Páginas     | `@axe-core/playwright` em todas as telas públicas e logadas, claro/escuro, desktop/mobile, com dados reais | `apps/web/e2e/a11y.spec.ts` / CI          |
| Manual      | Teclado, reflow 320px, zoom 200%, leitor de tela                                                           | A cada tela nova (checklist do CLAUDE.md) |

## Auditoria de 05/11/2026

Escopo: todas as telas (página inicial, convite, painel, disponibilidade, encontros, encontro, ranking, decks, deck, importar deck, grupo, perfil).
Método: axe-core (WCAG 2.0/2.1/2.2 A e AA) com dados reais em Chromium desktop e Pixel 7, temas claro e escuro;
navegação por teclado automatizada (ordem e visibilidade do foco), reflow em 320px, revisão de código dos componentes.

### Problemas encontrados e corrigidos

| #   | Problema                                                                                                                                | Critério         | Severidade | Correção                                                                                                           |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ---------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | Texto secundário (`zinc-500`) sobre fundos `zinc-100` e cabeçalhos de tabela com contraste abaixo de 4,5:1 (painel, encontros, ranking) | 1.4.3 (AA)       | Alta       | `muted` e cabeçalhos passam a `zinc-600` / `zinc-400` no escuro                                                    |
| 2   | Bordas de campos (`zinc-300`/`zinc-700`) com contraste ~1,5:1 contra o fundo                                                            | 1.4.11 (AA)      | Alta       | Bordas `zinc-500` (≥ 3:1 nos dois temas)                                                                           |
| 3   | Sem link para pular a navegação                                                                                                         | 2.4.1 (A)        | Alta       | "Pular para o conteúdo" visível ao receber foco, apontando para `<main id="conteudo">`                             |
| 4   | Páginas de encontro, deck e importar deck com título genérico ("Bora Marcar")                                                           | 2.4.2 (A)        | Média      | `generateMetadata` com o nome do encontro/deck                                                                     |
| 5   | Vários botões "Remover" iguais na mesma página (partidas, disponibilidades, deck)                                                       | 2.4.6 (AA)       | Média      | Nome com contexto: "Remover partida 2", "Remover disponibilidade de …", "Remover deck …"                           |
| 6   | Links "Buscar substitutos no Scryfall" idênticos e abrindo nova aba sem aviso                                                           | 2.4.4 (A), 3.2.5 | Média      | Contexto da função e "(abre em nova aba)" em texto para leitores de tela, mantendo o texto visível no nome (2.5.3) |
| 7   | Seletor de importação usava `role="tab"` sem painéis nem setas                                                                          | 4.1.2 (A)        | Média      | Grupo de botões com `aria-pressed`                                                                                 |
| 8   | Navegação sem rótulo e sem indicar a página atual                                                                                       | 1.3.1, 2.4.8     | Média      | `<nav aria-label>` + `aria-current="page"` (também destacado visualmente)                                          |
| 9   | Tabelas sem `scope` nos cabeçalhos e ranking sem legenda                                                                                | 1.3.1 (A)        | Baixa      | `<th scope="col">` e `<caption class="sr-only">`                                                                   |
| 10  | Grupo de presença (Vou/Talvez/Não vou) sem rótulo                                                                                       | 1.3.1 (A)        | Baixa      | `role="group"` com `aria-label`                                                                                    |
| 11  | Títulos de validação/sugestões do deck como parágrafos                                                                                  | 1.3.1 (A)        | Baixa      | `<h2>`/`<h3>`                                                                                                      |
| 12  | Barras de gráfico (cores de mana, nota) sem alternativa, com `title` como única descrição                                               | 1.1.1 (A)        | Baixa      | Marcadas como decorativas (`aria-hidden`); os números já estão em texto                                            |
| 13  | Checkbox e radio com 13px                                                                                                               | 2.5.8 (AA)       | Baixa      | 20px + rótulo clicável, na cor da marca                                                                            |
| 14  | Seta do `select` colada na borda                                                                                                        | Usabilidade      | Baixa      | Classe `select` com seta própria e espaçamento                                                                     |
| 15  | Ícone de calendário dos campos de data quase invisível no tema escuro                                                                   | 1.4.11 (AA)      | Baixa      | `color-scheme: dark` nos campos                                                                                    |
| 16  | Transições sem respeitar "reduzir movimento"                                                                                            | 2.3.3 (AAA)      | Baixa      | `motion-reduce:transition-none` nos botões                                                                         |

Resultado após as correções: **0 violações** do axe em 15 telas × 2 temas × 2 dispositivos; foco visível em todos os elementos;
sem rolagem horizontal em 320px.

### Revisão de 05/11/2026 (importação do Moxfield e cursor)

| Problema                                                                                              | Critério            | Correção                                                                             |
| ----------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------ |
| Botões, rótulos de checkbox/radio e selects sem cursor de "mãozinha" (o Tailwind v4 removeu o padrão) | Usabilidade         | `cursor: pointer` global para elementos clicáveis e `not-allowed` para desabilitados |
| Placeholder com contraste baixo                                                                       | 1.4.3 (boa prática) | `placeholder:text-zinc-500` / `zinc-400` no escuro                                   |
| Falha do Moxfield mostrava só um erro genérico                                                        | 3.3.3 (AA)          | Passo a passo em `role="alert"`, troca para "Colar lista" e foco no campo de texto   |

### Revisão: Choices do design system (15/11/2026)

- **Site** (React Aria `RadioGroup`): rádio de verdade por baixo (teclado com setas, nome e estado anunciados, `name` envia em formulários); variantes `chips` e `cards`; rótulo do grupo visível ou só para leitor de tela quando já há título ao lado; dica e erro ligados ao grupo. Substitui 8 grupos de rádio (tema, visibilidade do deck, imprimir, modo de cor da coleção, tipo de feedback, vencedor no modo mesa, time vencedor, consentimento). Entrou em `a11y.test.tsx`.
- **App**: `radiogroup` com nome e opções `radio` com `checked` (em `accessibilityState` e em `aria-checked`, que o React Native Web atual exige); linha rolável para listas longas (dias, tipos de jogo); opções com nome acessível próprio quando o texto não basta ("Deck de Ana: Omnath"). Substitui 26 grupos, inclusive as duas cópias locais de `Choices`; títulos repetidos acima dos grupos foram unificados no rótulo do componente.
- Ficam fora: o "Venceu" por linha do formulário de partida no site (rádio embutido numa linha com deck e ordem), a grade de imagens do seletor de edição e as miniaturas de disposição da mesa.

### Revisão: NumberField do design system (15/11/2026)

- **Site** (React Aria): rótulo visível associado; dica e erro ligados por `aria-describedby`/`aria-invalid`; setas ↑/↓ no campo mudam o valor e os botões −/+ ficam fora da ordem de Tab (padrão ARIA spinbutton); o nome dos botões diz rótulo e valor atual ("Cópias: aumentar (agora 3)"), sem repetir o rótulo; desabilitados nos limites. Sem separador de milhar. Entrou em `a11y.test.tsx`.
- **App**: os mesmos nomes nos botões −/+ (desabilitados nos limites); o valor é um botão "Rótulo: valor" com dica "toque duas vezes para digitar", que abre o teclado numérico e confirma ao sair, ajustado aos limites; variante escura para o painel da mesa.
- Substitui os 11 campos numéricos do site e as quatro cópias de "−/+" do app (configurações do grupo, painel do jogador na mesa, edição de deck, coleção).

### Revisão: agenda madura (grade semanal, regras semanais, membros)

- **Grade semanal**: padrão ARIA _grid_ — uma parada de Tab, setas, Home/End, PageUp/PageDown; cada célula tem nome completo ("quinta-feira, 12 de novembro, 19h: 3 pessoas disponíveis (…). Você está disponível."), `aria-pressed` para o próprio horário e `aria-disabled` quando o horário vem de regra semanal. A cor (mesa fechada) sempre acompanha o número e a legenda; o próprio horário tem contorno, e a regra semanal tem o símbolo ↻.
- **Formulário**: escolha "Uma vez / Toda semana" com `aria-pressed`, dias em `<fieldset>/<legend>`, dica do horário que atravessa a meia-noite ligada por `aria-describedby`.
- **Membros**: ações agrupadas com rótulo ("Ações para Bia"), nomes com contexto em texto para leitores de tela, confirmação em dois cliques para remover/transferir/sair, e motivo visível quando "Sair" está desabilitado.
- **Gráfico da curva de mana**: as barras não apareciam (altura em % sem contêiner com altura definida). Corrigido e coberto por teste E2E que mede a altura renderizada; cada coluna tem nome acessível ("Custo 3: 2 cartas").

### Revisão: ícones (Lucide)

- Ícones são decorativos (`aria-hidden`, `focusable="false"`) e sempre acompanham texto; os nomes acessíveis não mudaram (coberto por teste).
- Mapa semântico único (`components/icons.tsx`): a mesma ação usa sempre o mesmo ícone.
- Botão "Sair": a partir de telas `sm` mostra só o ícone (o texto fica `sr-only` e em `title`), para o cabeçalho caber numa linha; no celular mostra ícone + texto.
- Ícone de link externo junto do aviso "(abre em nova aba)" para leitores de tela.

### Revisão: avisos por e-mail

- **Perfil**: a opção "Receber avisos por e-mail" é um checkbox nativo com rótulo clicável e a explicação ligada por `aria-describedby`; testado por teclado (Espaço) em E2E e pelo axe no componente e na página.
- **E-mails**: `<html lang>` no idioma de quem recebe, `<title>`, texto escapado, versão em texto puro equivalente, link com texto descritivo ("Abrir o encontro"), contraste ≥ 4,5:1 (botão roxo com texto branco, rodapé zinc-600) e informação nunca só em cor. Datas por extenso no fuso de quem recebe.

### Revisão: tipos de jogo e partidas

- **Formulário de partida**: jogadores em lista (não tabela), para caber em 320px; "Jogou" dentro de `<fieldset>/<legend>` com a contagem exigida pelo tipo de jogo ligada por `aria-describedby` e anunciada em texto (não só pelo botão desabilitado). O radio "Venceu" tem nome com contexto ("Venceu: Bia") que começa pelo texto visível (WCAG 2.5.3). Em Two-Headed Giant, cada jogador tem um select "Time de …" e o vencedor é escolhido por time em outro `<fieldset>`.
- **Detalhes opcionais** num `<details>/<summary>` nativo (teclado e leitor de tela sem ARIA extra).
- **Editar partida**: botão de disclosure com `aria-expanded`/`aria-controls`; o nome não muda ao abrir. Ao salvar, o formulário fecha e o foco volta para o botão (testado em unidade e E2E).
- **Partidas**: cada partida tem `<h3>` com o tipo de jogo; vencedor indicado por texto ("Venceu"), ícone e fundo (cor não é a única pista). A arte do comandante é decorativa (`alt=""`): o nome do deck e do comandante estão em texto. Corrigida rolagem horizontal em 320px (itens do grid sem `min-w-0`).
- **Configurações do grupo**: campos numéricos com `<label>`, regras dos pontos explicadas em texto ligado aos campos; membros comuns veem os valores desabilitados com o motivo.

### Revisão: ranking, estatísticas e temporadas

- **Filtros** em `<form method="get">` nativo (funciona sem JavaScript, URL compartilhável); o filtro aplicado é repetido em texto ("Mostrando: …").
- **Tabelas** com `<caption>` (sr-only), `th scope="col"` e nome do jogador como `th scope="row"`. Tabelas largas ficam numa região rolável com `role="region"`, nome e `tabIndex=0` (WCAG 2.1.1 / axe `scrollable-region-focusable`), sem rolar a página em 320px.
- **Confronto direto**: matriz com explicação visível ligada por `aria-describedby`; células "2 × 1" com `title` por extenso; diagonal "—" escondida de leitores de tela.
- **Decks e comandantes**: arte decorativa (`alt=""`), nome e números em texto; link para o deck.
- **Temporadas**: datas digitadas no fuso do usuário (primeiro e último dia, inclusive); remoção com confirmação em dois cliques e contexto para leitores de tela.

### Revisão: decks visuais

- **Lista de decks**: cartões com um único link (o nome; `::after` cobre o cartão), foco visível no cartão inteiro (`has-[a:focus-visible]`), arte decorativa (`alt=""`). Identidade de cor com letra sobre fundo claro (contraste ≥ 7:1) e nome das cores em `sr-only`.
- **Deck**: imagem do comandante com `alt` = nome da carta; fundo desfocado decorativo. Modos "Visual/Lista" com `aria-pressed`.
- **Modo visual**: cada carta é um botão "Ampliar {carta}" que abre `<dialog>` nativo (`showModal`: foco preso, Esc fecha, foco volta ao botão). Selos de quantidade e proxy ficam fora do botão para o nome acessível bater com o conteúdo (axe `label-content-name-mismatch`, WCAG 2.5.3) e a informação também aparece em texto abaixo da imagem.
- **Responsivo**: 2 colunas no celular, 3–4 no iPad, até 6 no desktop; sem rolagem horizontal em 320px. Animações de hover com `motion-reduce:`.

### Revisão: cabeçalho, menu da conta e membros

- **Cabeçalho em duas linhas**: marca com o grupo ativo embaixo (truncado com reticências) e menu da conta na primeira; navegação na segunda (rola horizontalmente no celular). Não quebra com nomes de grupo longos nem com rótulos maiores em inglês (testado em E2E).
- **Menu da conta**: padrão _disclosure_ de navegação (botão com `aria-expanded`/`aria-controls` e lista de links), não `role="menu"`, porque os itens são links comuns. Esc fecha e devolve o foco ao botão; clique fora e troca de página também fecham. Nome do botão começa pelo texto visível ("Ana (Menu da conta)").
- **Perfil x Configurações**: "Perfil" mostra dados e resumo do usuário (e futuramente conquistas); fuso, idioma e avisos por e-mail ficam em "Configurações". O link de descadastro dos e-mails aponta para Configurações.
- **Membros do grupo**: ações recolhidas atrás de "Gerenciar (Nome)" (disclosure), abertas numa faixa própria abaixo do nome — os botões não disputam espaço com o nome nem desalinham a lista.

### Revisão: símbolos de mana

- Símbolos reais do Mana Font (subconjunto em `src/styles/mana.css`, fonte `public/fonts/mana.woff2`) no lugar das letras W/U/B/R/G/C: identidade de cor, símbolos de mana do deck e custo das cartas.
- Os glifos são decorativos (`aria-hidden`); o texto vem junto: custos têm `role="img"` com nome por extenso ("Custo de mana: 2, verde", híbridos "branco ou azul", phyrexianos), e identidade/contagem de cores têm o nome da cor em `sr-only`. Cada cor tem um desenho próprio, então a cor não é a única pista.
- Os seletores do Mana Font foram prefixados com `.ms` (ex.: `.ms.ms-1`) porque `ms-1`, `ms-2`… também são utilitários do Tailwind (margem): sem isso, um `ms-1` comum ganhava um glifo e mudava o nome acessível de títulos — pego pelo teste E2E.
- A barra de símbolos agora usa `flex-grow` proporcional (antes, larguras em % podiam esconder a última cor).

### Revisão: editor de deck

- **Busca de cartas**: padrão ARIA 1.2 _combobox_ com `listbox` (`aria-expanded`, `aria-controls`, `aria-activedescendant`); setas navegam, Enter escolhe, Esc fecha; instrução em `aria-describedby` e quantidade de sugestões anunciada numa região `aria-live`. Clique na sugestão usa `mousedown` para não perder a escolha no `blur`.
- **Modo Editar** (só o dono, terceiro botão com `aria-pressed`): tabela com cabeçalhos visíveis; cada campo tem nome com contexto ("Quantidade de Forest", "Proxies de Forest"); salva ao sair do campo ou com Enter e confirma numa região `role="status"` sempre presente. Remover usa confirmação em dois cliques; no celular o botão mostra só o ícone, com o texto para leitores de tela.
- **Exportar/atualizar**: botões com texto, resultado em `role="status"`, lista colada num `<details>` com instrução ligada ao campo.

### Revisão: perfis, conquistas e visibilidade

- **Conquistas**: lista de selos; desbloqueada com ícone próprio, fundo e a data em texto; bloqueada com cadeado, "Bloqueada" para leitores de tela e o progresso em texto ("3 de 10") — a barra é decorativa.
- **Perfil de outro jogador**: links a partir do grupo e do ranking; título da aba com o nome; sem e-mail.
- **Visibilidade do deck**: três opções em `fieldset/legend` com rótulo, ícone e explicação clicáveis; o selo de visibilidade usa texto + ícone.

### Revisão: análise de deck (Tagger, bracket, mana, mão inicial)

- **Formato na importação**: `select` com rótulo e dica ligada por `aria-describedby`; "Detectar automaticamente" explica o que acontece.
- **Funções**: cada função é um `h3` com contagem e meta em texto (meta não atingida tem ícone de alerta **e** a palavra "meta"); "Ver cartas" é `details/summary` com o nome da função para leitores de tela.
- **Alternativas**: botão com `aria-expanded`/`aria-controls` e nome com contexto ("Ver alternativas (Ramp)", contendo o texto visível — WCAG 2.5.3); a região de resultados é `aria-live="polite"`; imagens decorativas (`alt=""`) porque o nome da carta está em texto; link do Scryfall avisa que abre nova aba.
- **Bracket**: valor e motivos em texto; a fonte dos dados (Spellbook ou só Game Changers) é dita na tela. Na lista de progresso, a trilha é uma `<ol>` com `aria-current="step"` nos brackets estimados (o número e o nome também em texto para leitor de tela), o total é um `role="meter"` e cada critério é um item com título `<h3>`, estado em texto ("Conta", "Livre", "Não conferido") e contador em texto — as casas coloridas são decorativas (`aria-hidden`). As animações (entrada dos cards, casas e trilha) só rodam sem `prefers-reduced-motion`. axe sem violações com critérios marcados, claro/escuro, 1280 e 360 px.
- **Base de mana e mão inicial**: tabelas com `th scope="col"`/`scope="row"` e `caption`; situação com ícone **e** texto ("Suficiente"/"Poucas fontes"); barras de probabilidade decorativas, com o valor em texto ao lado.
- **Atualizar análise**: resultado em `role="status"`; o ícone girando respeita `motion-reduce`.

### Revisão: folha de proxies no navegador

- Página `/decks/:id/imprimir` com pré-visualização em milímetros reais, numa região rolável focável; cada página tem nome ("Página 1 de 5") e cada carta usa `alt` com o nome. Botão "Imprimir / salvar como PDF" com texto; instruções de impressão em texto. Na impressão, cabeçalho e instruções somem (`print:hidden`).

### Revisão: edições das cartas

- **Escolher edição**: botão com texto visível ("Edição: CMM #400" ou "Escolher edição") e o nome da carta para leitores de tela; abre um `<dialog>` modal com título, que fecha com Esc e devolve o foco ao botão.
- As edições são um grupo de `radio` nativo (`fieldset/legend`), com nome da edição, código e número em texto; a imagem é decorativa. A edição selecionada tem borda **e** fundo; a edição em uso diz "Em uso" em texto. O número de resultados do filtro é anunciado (`role="status"`).
- Campos de quantidade/proxies e "Remover" incluem a edição no nome acessível quando conhecida ("Quantidade de Sol Ring (CMM #400)"), para distinguir linhas da mesma carta.

### Revisão: histórico de encontros

- Formulário com `role="search"` e nome, campos com `label` (a dica da busca ligada por `aria-describedby`); funciona sem JavaScript (GET).
- Resultado com título que diz quantos encontros foram encontrados; situação com selo em texto.
- Paginação em `<nav>` com nome, links "Anterior"/"Próxima" com texto e a página atual com `aria-current="page"`.

### Revisão: escolha de tema

- Em Configurações, "Tema" é um `fieldset/legend` com três `radio` nativos (Automático, Claro, Escuro), com ícone **e** texto; a dica está ligada ao grupo.
- O tema salvo é aplicado por um script no `<head>` antes da primeira pintura (sem piscar) e define `color-scheme`, então controles nativos e barras de rolagem acompanham. Os testes de axe continuam rodando nos dois temas.

### Revisão: gráficos interativos da análise

- **Curva de mana**: cada barra é um `button` com `aria-pressed` e nome com o custo e a contagem ("Custo 3: 5 cartas"); o número fica visível acima da barra. As cartas do custo escolhido aparecem numa região `aria-live` logo abaixo, e a barra escolhida muda de cor **e** o rótulo fica em negrito sublinhado.
- **Nota**: cada componente é um disclosure (`aria-expanded`/`aria-controls`) com a pontuação em texto; o painel diz se está dentro, abaixo ou acima da meta (ícone **e** texto), explica o cálculo e lista as cartas que contam. As barras continuam decorativas.

### Revisão: comparação com outros decks

- Tabela com `caption` ("Este deck × média de N decks"), `th scope="col"`/`scope="row"`; a diferença é texto com sinal ("+1,5", "−15", "igual"), sem depender de cor.
- Link "Ver o comandante no EDHREC" avisa que abre em nova aba; listas de cartas em texto.

### Revisão: cartas de duas faces

- "Virar" é um botão com texto visível, `aria-pressed` e o nome da carta para leitores de tela; fica fora do botão "Ampliar" (nada de botão dentro de botão).
- No diálogo, "Frente" e "Verso" são botões com `aria-pressed` num grupo nomeado ("Faces da carta"); o `alt` da imagem muda para o nome da face mostrada.

### Revisão: painel, nomes clicáveis e foil

- Painel: números em texto (o anel de aproveitamento, as barras de atividade e o pódio são decorativos, com tabela ou texto equivalente); as "Últimas partidas" usam letras (V/D/E) além da cor e tem o texto por extenso para leitores de tela; avatares decorativos com os nomes em `sr-only`.
- Nomes de jogador são links com sublinhado (não só cor); nomes de carta são botões (`aria-haspopup="dialog"`) com sublinhado pontilhado, cujo nome acessível é o próprio nome da carta. O diálogo devolve o foco ao botão ao fechar.
- Foil: caixa de seleção com rótulo visível e o nome da carta para leitores de tela; selo com "✦ Foil" em texto; o brilho é decorativo e para com "reduzir movimento".
- Achado e corrigido: o diálogo da carta dentro de um parágrafo causava erro de hidratação (o React refazia a página e perdia o tema escuro escolhido). Agora ele é criado no primeiro clique, fora do texto.

### Revisão: rebranding ArcanaKin (cores e logotipo)

- Cores vêm dos design tokens (`packages/tokens`), com testes de contraste para todos os pares usados: texto ≥ 4,5:1 (inclusive o secundário sobre o Pergaminho, as superfícies e o hover), bordas de campos e anel de foco ≥ 3:1, nos temas claro e escuro.
- O Dourado só aparece como preenchimento com texto Noite por cima (11:1) ou como texto em versões escuras (`accentText`); o Mana como texto usa tons escuros no claro e claros no escuro.
- O logotipo é SVG com a cor do texto: com nome ("ArcanaKin") quando sozinho num link ou como título da tela de entrada do app; decorativo (`aria-hidden`) quando o nome já está na página.
- O vídeo do topo continua decorativo, com botão de pausar e o texto sobre camadas escuras.

### Revisão: trocar lugares no modo mesa

- No modo de troca, cada área vira um botão com nome ("Escolher Ana para trocar de lugar") e estado (`aria-pressed`/`selected`); o botão central vira "Pronto" com texto visível; a troca é anunciada numa região viva ("Ana e Bia trocaram de lugar.") e "Desfazer" volta a ordem.

### Revisão: deck no app

- Cada carta é um botão com quantidade, nome, edição e proxies no nome ("2 × Sol Ring, CMM, 1 proxy") e dica de que abre a carta; a carta grande tem a imagem com o nome como rótulo, botão para ver o verso e o texto da carta em texto.
- A barra da nota é decorativa (o número está em texto); cada faixa da curva é lida como "Custo 3: 12 cartas". Problemas de validação têm ícone e texto, não só cor.

### Revisão: disponibilidade no app

- Dia, frequência, dias da semana e locais como `radio`/`checkbox` com estado; horários com botões −/+ de meia em meia hora (sem relógio nativo), com nome que diz o horário atual e valor anunciado.
- Remover pede confirmação em dois toques ("Confirmar remoção") com o contexto no nome do botão; "Não posso nesta data" e "voltar a poder" dizem a data. Mensagens de resultado em região viva; erros como alerta.

### Revisão: painel no app (14/11/2026)

- Aba inicial "Início": cartões com título (`header`); números lidos como "Aproveitamento: 50%, 2 vitórias em 4 partidas" (rótulo, valor e dica num só elemento); forma recente em letras com o nome completo no rótulo acessível (V/D/E → Vitória/Derrota/Empate). Próximo encontro é um link com título, data e local; pódio são botões que abrem o perfil; comandantes com arte decorativa e texto completo.

### Revisão: organizar encontro no app (14/11/2026)

- Cartão "Organizar" só para quem pode: "Editar encontro" alterna o formulário (`expanded`); dia como `radiogroup` horizontal (inclui o dia atual do encontro, mesmo passado), horários com −/+ e local como `radio`; cancelar e remover partida em dois toques com o contexto no nome; reabrir simples. Resultado e erros em região viva. "Compartilhar" usa a folha nativa com o mesmo texto do site.

### Revisão: decks no app, importar e ferramentas (14/11/2026)

- Importar: forma de importação, tipo de jogo como `radiogroup`/`radio`; campos com rótulo e dica; botão desabilitado até haver link ou lista; erro em `alert` e cartas não achadas em região viva.
- Ferramentas do dono (seção da pilha): nome, tipo de jogo e visibilidade com dica do que cada opção significa; "Salvar" só com mudança; atualizar e exportar com resultado em região viva; exportar usa a folha nativa; excluir em dois toques com o nome do deck.

### Revisão: coleção no app (14/11/2026)

- Galeria em 3 colunas: cada carta é um botão com nome, cópias e acabamento/edição no rótulo; a quantidade também aparece sobre a imagem. Totais (linhas, cópias, valor) num título com região viva que muda com os filtros.
- Adicionar: campo com sugestões do Scryfall como botões ("Usar Sol Ring"), cópias com −/+ (valor anunciado), foil como `checkbox`; erro em `alert`, confirmação em região viva.
- Folha da carta: imagem com nome, edição e ilustrador em texto, −/+ de cópias com valor anunciado (0 remove), foil como `checkbox`, decks em que está, remover em dois toques com o nome da carta.

### Revisão: configurações do grupo, temporadas e filtros do ranking no app (14/11/2026)

- Números (mesa, duração, pontos) com −/+ e o valor no nome acessível ("Vitória: aumentar (agora 3)"), desabilitados nos limites e para quem não pode editar (com o motivo em texto); tipo de jogo padrão como `radiogroup`. "Salvar" só com mudança válida (vitória > empate ≥ derrota).
- Temporadas: datas digitadas com dica de formato (sem relógio nativo), botão desabilitado até ficar válido; remover em dois toques com o nome.
- Ranking: período (inclui temporadas) e tipo de jogo como `radiogroup` horizontais; total de partidas do período em região viva.

### Revisão: editar cartas do deck e partidas no app (14/11/2026)

- "Editar cartas" alterna o modo (`expanded`); cada linha vira cópias e proxies com −/+ (nome e valor atual no rótulo, limites respeitados), "Edição" com o nome da carta no rótulo e "Remover" em dois toques. Adicionar carta: nome com sugestões como botões, board como `radiogroup`, cópias com −/+. Resultado de cada ação em região viva; cartas não achadas em `alert`.
- Seletor de edição: lista com filtro (mesma regra do site, inclusive ilustrador), contagem anunciada, cada impressão é um botão com edição, código, número e ilustrador, e "Em uso" marcado em texto e borda.
- Editar partida reaproveita o formulário de registrar, preenchido com a partida; título da tela muda para "Editar partida".

### Revisão: ajuda / FAQ (13/11/2026)

- Site: cada pergunta é um `<details>/<summary>` nativo (abre com Enter/Espaço, estado anunciado, sem JavaScript), com âncora por seção e índice no topo; seta decorativa gira com `motion-reduce`. Texto fixo em dois idiomas, sem dados de pessoa. Rota na lista do E2E (`/ajuda`, pública).
- App: cada pergunta é um botão com `accessibilityState.expanded`; os passos são numerados em texto.

### Revisão: configurações no app (13/11/2026)

- Fuso em texto com rótulo ("Fuso horário: America/Sao_Paulo") e botão para usar o fuso do aparelho quando difere (sem lista nativa gigante); idioma como `radiogroup`/`radio`; avisos por e-mail como `Switch` com rótulo e dica. "Salvar" só habilita com mudança; resultado em região viva.

### Revisão: seu grupo no app (13/11/2026)

- Convite: link selecionável e código lidos com rótulo ("Código de convite: A B C D…", letra a letra); compartilhar usa a folha nativa do sistema. Gerar novo convite e todas as ações destrutivas (remover membro, sair, passar a posse, remover local) usam o `ConfirmButton` compartilhado em dois toques, com o nome do alvo no nome acessível; dono(a) com outras pessoas no grupo vê "Sair" desabilitado e o motivo em texto.
- Membros: o nome é um botão que abre o perfil ("Ver perfil de …"); papel em texto; só as ações permitidas aparecem (mesmas regras do site, conferidas de novo no servidor). Erros por membro em `alert`.
- Locais: campos com rótulo visível; "Adicionar" desabilitado sem nome; resultado em região viva.

### Revisão: perfil do jogador no app (13/11/2026)

- Aberto pelo ranking (cada linha é um botão com o resumo da posição e a dica "Ver perfil de …") e por "Meu perfil" na aba Conta. Foto/iniciais são decorativas (nome no título ao lado).
- Resumo em caixas lidas como "Partidas: 12" (rótulo e valor num só elemento); títulos, grupos e papéis em texto.
- Cada conquista é um elemento só, lido como "Nome. Descrição. Conquistada em … · 3 vezes" ou "Bloqueada · Progresso: 12 de 50"; a estrela cheia/vazia e a opacidade só reforçam o texto. Contraste AA (tokens `accent`/`onAccent`).
- Decks visíveis como botões com nome ("Abrir deck …"); 404 (sem grupo em comum) vira um aviso em texto, não um erro genérico.

### Revisão: histórico de encontros no app (13/11/2026)

- Filtros como `radiogroup`/`radio` com estado (situação, jogador) e campo de busca com rótulo visível e dica; a busca espera meio segundo depois de digitar, sem botão extra. "Limpar filtros" só aparece quando há filtro.
- Total de resultados em título com região viva (anuncia "12 encontros" ou "Nenhum encontro com esses filtros" a cada busca); cada encontro é um link com nome completo (título, situação, data, local, partidas, presenças e vencedores). Situação em texto, não só em cor.
- Paginação como `toolbar` com Anterior/Próxima (desabilitados nas pontas) e "Página X de Y" em região viva.

### Revisão: app mobile (primeira versão)

- Botões com alvo mínimo de 44 pt, `accessibilityRole="button"` e estado (`disabled`, `selected`/`checked`); escolhas únicas (presença, grupo ativo) como `radiogroup`/`radio`.
- Títulos de tela e de seção com `accessibilityRole="header"`; itens de lista com um rótulo completo (encontro: título, data, local e situação; ranking: posição, nome, pontos e vitórias).
- Erros e confirmações em regiões vivas (`accessibilityRole="alert"`, `accessibilityLiveRegion`); carregamento com rótulo.
- Cores com contraste AA nos temas claro e escuro (segue o tema do aparelho); texto escala com o tamanho de fonte do sistema (até 2×).
- Modo mesa no app: cada metade da área é um botão com nome e vida atual ("Tirar 1 de vida de Ana (vida 38)"), a vida é anunciada numa região viva, segurar (ou tocar duas vezes e segurar, com leitor de tela) soma 10; nome do jogador abre a folha com marcadores em botões −/+ com nome e valor; monarca e desistir como `switch`; escolhas (tipo de jogo, jogadores, decks, vencedor) como `radio`/`checkbox`. Texto branco sobre as cores das áreas com contraste AA (mesmas cores do site).
- Marcar encontro e registrar partida (11/11/2026): campos de texto com rótulo visível que também é o nome acessível (`TextField`); dia, horários, local, tipo de jogo, deck, vencedor e quem começou como `radiogroup`/`radio`; jogadores e "Definir horário de término" como `checkbox`; horários com botões −/+ nomeados ("Começa às: meia hora mais cedo (agora 19:00)") e valor anunciado; o número do assento aparece no texto do botão do jogador ("2. Ana"), não só na cor; erros de validação em `alert` antes de enviar, com as mesmas regras do servidor; os botões de deck incluem o nome do jogador ("Deck de Ana: Atraxa").
- Pendente: passada manual com TalkBack e VoiceOver, e testes automatizados de acessibilidade no app.

### Revisão: página inicial

- Vídeo do topo decorativo (`aria-hidden`, sem som) com botão de pausar/reproduzir com nome (WCAG 2.2.2); com "reduzir movimento" ele não toca sozinho. O texto fica sobre camadas escuras para manter o contraste em qualquer quadro do vídeo.
- Um `h1`, seções com `h2` (rótulo de cada seção) e numeração decorativa (`aria-hidden`); navegação por âncoras em `<nav>` com nome; a barra da nota é decorativa e os números estão em texto ao lado.
- Links externos avisam que abrem em nova aba; o mesmo conteúdo para quem entrou ou não, com "Ir para o painel" ou "Entrar no painel" no menu superior.

### Revisão: locais e mapas

- O mapa é complementar (`role="region"` com nome): endereço, complemento, anfitrião e links de rota ficam sempre em texto; ajustar o pino é opcional e quem não usa mouse escolhe o ponto pelo autocompletar do endereço.
- Endereço como `combobox` (setas, Enter, Esc) com dica ligada por `aria-describedby` e número de sugestões anunciado; também aceita texto livre.
- Botões "Editar" e "Remover" com o nome do local para leitores de tela; links de rota avisam que abrem em nova aba e dizem o destino.

### Revisão: disposição da mesa e opções na área do jogador, no app (15/11/2026)

- As opções de cada jogador (dano de comandante, marcadores, monarca, desistir, girar a área) abrem **dentro da área dele**, já viradas para quem está sentado ali. Dois caminhos: deslizar "para cima" do lado do jogador (o gesto só conta se for mais "para cima" que "para o lado", para não abrir sem querer) ou tocar no nome (botão com nome acessível "Dano de comandante, marcadores e opções de …"). A área tem dica de acessibilidade explicando o gesto; o painel tem botão "Fechar as opções de …".
- Leitor de tela: o painel é `accessibilityViewIsModal` dentro da área; −/+ com nome e valor, monarca e desistir como `switch`.
- Disposição da mesa no menu central: miniaturas como `radiogroup`/`radio`, cada uma lida como "Disposição 2: em cima, à direita, embaixo, à esquerda" (o lado de cada jogador, em texto); "Desfazer os giros individuais" aparece quando há giro.

### Revisão: modo mesa

- Cada área é uma `region` com nome; "−" e "+" são botões com nome completo ("Tirar 1 de vida de Ana (vida 38). Segure para tirar 10.") e a vida é anunciada numa região viva, com o motivo da eliminação.
- O número grande é decorativo (`aria-hidden`) porque está no anúncio e no nome dos botões; segurar tem alternativa (vários toques, ou o diálogo de marcadores).
- Diálogos nativos (`<dialog>`) com nome, Esc fecha; marcadores com botões "Aumentar/Diminuir {nome}" e valor anunciado.
- Cores das áreas com texto branco em contraste AA; a eliminação aparece com texto, não só escurecendo a área.
- **Tela cheia e tela acesa (13/11/2026)**: a tela cheia é pedida no toque em "Começar" (gesto do usuário) e tem um botão no menu com `aria-pressed`; onde não há a API (Safari e Chrome do iPhone) o menu explica, em texto, como instalar na tela inicial. A tela acesa usa o wake lock ou, sem ele, um vídeo mudo de 1 px com `aria-hidden` e fora da ordem de foco; o resultado ("tela acesa" ou o que fazer quando não deu) fica numa região `status` do menu, sem modal. Como app instalado, o tabuleiro respeita as áreas seguras (`viewport-fit=cover` + `env(safe-area-inset-*)`).

### Pendências e limitações conhecidas

- **Leitor de tela real**: os testes cobrem o que é automatizável; falta uma passada manual com VoiceOver e NVDA nos fluxos de registrar partida e importar deck.
- **Mensagens de erro de formulário**: aparecem em `role="alert"`, mas ainda não são ligadas ao campo com `aria-describedby`/`aria-invalid` (a maioria dos erros vem do servidor e não é de um campo só).
- **Campos obrigatórios**: os opcionais estão marcados como "(opcional)"; considerar também um indicador visual nos obrigatórios em formulários longos.
- **Login com Google**: depende da tela do Google (fora do nosso controle).

## Privacidade e LGPD (11/11/2026)

- **Aviso de cookies**: região com título (`<section aria-labelledby>`), não modal, no fim da ordem de foco. Enquanto está na tela, a página reserva o espaço dele (`scroll-padding-bottom` e `padding-bottom`), para nenhum elemento focado ficar escondido atrás do aviso (2.4.11). "Aceitar" e "Recusar" têm o mesmo estilo e texto visível.
- **Configurações → Privacidade e dados**: escolha de cookies em `fieldset/legend` com rádios e confirmação em `role="status"`. "Excluir minha conta" usa a confirmação em dois cliques do projeto, com o aviso em `role="alert"` ligado ao botão por `aria-describedby`.
- **Botão "Voltar"**: link com texto visível, alvo ≥ 24px, no mesmo lugar em todas as páginas internas (3.2.3).
- **/privacidade**: um `h1`, seções numeradas com `h2` e índice com links para as âncoras; entra no teste axe de páginas públicas.

## Seções em pilha e fluxo de mana (11/11/2026)

- **Pilha**: é só layout ligado à rolagem, sem animação automática. Títulos continuam `h2` na ordem do documento. A seção coberta esmaece no máximo 40% e só depois de metade coberta: o título na faixa mantém ≥ 4,5:1 nos dois temas (claro 5,4:1; escuro 6:1). Foco de teclado que cairia atrás da seção seguinte faz a página rolar até ele aparecer (2.4.11); a seção não sai do lugar na pilha (12/11/2026: antes ela vinha para a frente e ficava por cima das outras durante a rolagem). Seção mais alta que a tela não gruda, então nada fica escondido embaixo das faixas. No app, com "reduzir movimento", a pilha é desligada. Disponibilidade, encontros, ranking e grupo (11/11/2026): mesma estrutura de títulos; no ranking, o `h2` "Estatísticas" passou para a primeira carta (os blocos seguem com `h3`), e no encontro o aviso de cancelado fica fora da pilha, logo abaixo do título. E2E de acessibilidade (axe, claro/escuro, desktop/celular) sem violações.
- **Fluxo de mana**: decorativo (`aria-hidden`/`accessibilityElementsHidden`, `pointer-events: none`), atrás do conteúdo, que fica em cartões opacos. Fios finos e semitransparentes (mais discretos no celular e no tema escuro). Movimento lento (2.2.2 não se aplica: é fundo, mas pausa fora da tela e com a aba escondida) e parado com `prefers-reduced-motion` / "reduzir movimento" (2.3.3). O axe não enxerga o canvas: o contraste de textos soltos sobre a faixa foi conferido à mão nas capturas (deck, coleção, perfil, painel; claro e escuro).

## Cartas holográficas e transições (11/11/2026)

- **Holo**: decorativo (camadas `aria-hidden`, nada depende do efeito). Inclinação pequena (até ~11°), sem piscar. Desligado por completo com `prefers-reduced-motion` (sem listeners de mouse nem de orientação). No celular, segue a orientação do aparelho só nas cartas à vista; no iPhone, a permissão de movimento é pedida no primeiro toque numa carta e pode ser negada sem prejuízo.
- **Holo mais suave** (12/11/2026): reflexo e camada foil ~20% mais fracos.
- **Virar a carta** (12/11/2026): giro curto (~300 ms) só visual; o estado continua no `aria-pressed` dos botões e a imagem troca o texto alternativo como antes. Desligado com "reduzir movimento".
- **Zoom da carta** (12/11/2026): só visual; o foco vai para o diálogo e volta para quem abriu como antes. Esc e clique no fundo fecham com a mesma animação; com "reduzir movimento", sem animação.
- **Diálogos** (12/11/2026): a página de trás não rola com o diálogo aberto (o espaço da barra de rolagem é mantido, sem pulo). Diálogo da carta no celular em uma coluna, carta no topo com altura limitada; sem rolagem horizontal em 320 px.
- **Transições entre telas**: esmaecer e deslize de 40 px, ≤ 400 ms; com "reduzir movimento", duração zero. O foco e o anúncio da página nova são os de sempre (a transição é só visual), e cliques não ficam bloqueados durante a animação.

## Identidade visual (11/11/2026)

- **Arte no topo** (painel e encontro): decorativa (`aria-hidden`, fundo em CSS), sob uma camada escura que mantém o texto claro com ≥ 7:1 mesmo sobre uma arte branca.
- **Barras nas cores do deck**: cada cor de mana tem um tom por tema com ≥ 3:1 contra a superfície (WCAG 1.4.11, teste em `tokens/flow.test.ts`); o valor de cada barra continua em texto. Decks de três ou mais cores usam um degradê dourado: no tema claro, o contorno de 1 px (`gold-700`, 5,4:1) dá o contraste; no escuro, todos os tons do degradê passam de 3:1 (o tom único escuro do claro parecia marrom). A barra selecionada da curva tem contorno, além do `aria-pressed` do botão.
- **Pódio**: texto escuro (noite) sobre ouro (8,1:1), prata (9,4:1) e bronze (6,3:1); reflexo animado só sem "reduzir movimento".
- **Estados vazios**: símbolos de mana decorativos (`aria-hidden`); a mensagem é o texto.
- **Fonte de display**: só nos títulos; `font-display: swap` e fontes de reserva serifadas (Georgia).

## Fechar diálogos clicando fora (11/11/2026)

- Todos os `<dialog>` modais do site (carta, edição, opções do jogador na mesa) fecham com um clique no fundo escurecido (`useLightDismiss`), além do Esc e do botão "Fechar", que continuam sendo o caminho para teclado e leitor de tela. O clique só conta se começou e terminou fora da caixa: arrastar uma seleção de texto para fora não fecha. Ao fechar, o foco volta para o botão que abriu.
- No app, os modais são de tela cheia (sem fundo à mostra); fecham pelo botão "Fechar" e pelo voltar do Android.

## Carregamento e ações (11/11/2026)

- **Toda ação na API** (`useApiAction`) deixa o botão que a disparou com `aria-busy="true"`. O ícone do botão vira um indicador girando (parado com "reduzir movimento") e o botão fica desabilitado **durante a espera pelo servidor**; antes, só ficava desabilitado depois da resposta. Uma ação de cada vez: clique duplo e Enter + "perdeu o foco" não repetem a ação.
- **Barra no topo** (`ActivityBar`) durante ações e mudanças de página (link interno para outra página), decorativa (`aria-hidden`), com "Carregando…" numa região de status para leitores de tela. Testes E2E que procuram mensagens de status devem filtrar pelo texto, porque essa região existe em todas as páginas.
- **Ações no diálogo da carta** (deck e coleção) são todas botões: "Edição: …" deixou de parecer link.

## Segurança (12/11/2026)

- A CSP e os cabeçalhos novos não mudam a interface. A `Permissions-Policy` não bloqueia os sensores de movimento (inclinação das cartas holográficas no celular). E2E de acessibilidade completo sem violações com a CSP aplicada.

## Avisos no celular (12/11/2026)

- **App**: "Avisos neste celular" é um `Switch` nativo com nome e dica acessíveis (`accessibilityLabel`/`accessibilityHint`); o texto da dica também aparece na tela. A permissão do sistema só é pedida quando a pessoa liga. Permissão negada e falhas aparecem como `accessibilityRole="alert"`, com botão para abrir as configurações do celular.
- **Notificações**: título e texto curtos, sem depender de cor ou ícone; tocar abre a tela do encontro ou a disponibilidade. Sem som próprio com o app aberto.

## Ranking: títulos das estatísticas (12/11/2026)

- "Sequências e mesa", "Confronto direto", "Decks mais jogados" e "Comandantes do grupo" agora usam o mesmo estilo de título das outras seções (`section-title`, fonte de display), porque cada um é uma carta da pilha e o título é o que fica à mostra na faixa. Continuam `h3` dentro de "Estatísticas" (`h2`), sem pular níveis. Não viraram `<section>` com nome para não duplicar a região "Confronto direto" da tabela com rolagem.

## Onboarding: convite e primeiros passos (12/11/2026)

- **Primeiros passos**: seção com `h2`, progresso em texto ("1 de 4 feitos"; a barra é decorativa), lista ordenada de links em que cada passo diz "Feito"/"A fazer" para leitores de tela, além do ícone e do riscado. "Dispensar" tem nome com contexto ("Dispensar os primeiros passos", contendo o texto visível) e devolve o foco ao `<main>` quando a seção some.
- **Convite**: um `h1`, contexto em texto simples, "Como funciona" com `h2` e lista ordenada. Boas-vindas na disponibilidade com `h2` e links-âncora para as seções do formulário.
- axe em jsdom (componente) e no E2E (painel e convite, claro/escuro, desktop/celular) sem violações.

## Feedback do beta (12/11/2026)

- **Site**: `h1`, tipo em `fieldset`/`legend` com rádios nativos, mensagem com `label` e dica ligada por `aria-describedby`, botão com texto. Depois de enviar, a confirmação vira `role="status"` e recebe o foco. Link no menu da conta (com `aria-current` na própria página) e no rodapé.
- **App**: tipo como `radiogroup` de botões com `accessibilityState.checked`, campo com rótulo visível e dica, confirmação e erro com `accessibilityRole="alert"`.
- axe em jsdom (componente) e no E2E (`/feedback`, `/admin`, claro/escuro, desktop/celular) sem violações.

### Revisão: beta assistido (8.5)

- `/admin`: grupos num `<fieldset>`/`<legend>` com checkboxes rotulados; data com `<label>` e dica em `aria-describedby`; "Encerrar beta" em dois cliques; confirmação em `role="status"` com foco. A tabela por grupo tem `<caption>` e `th scope`, e cabe em 360 px sem rolagem horizontal (uma região rolável exigiria foco por teclado).
- Faixa do painel: `<section>` com título, link "Enviar feedback" e "Dispensar" com nome acessível; ao dispensar, o foco vai para o conteúdo principal.
- axe sem violações no `/admin` com o beta rodando (E2E `beta.spec.ts`) e no `a11y.spec.ts`.

## Página inicial: "Veja por dentro" (15/11/2026)

- Abas do React Aria (`Tabs`): `tablist` com nome, `tab` com `aria-selected` e painel ligado por `aria-labelledby`; setas, Home e End trocam a tela, Tab sai das abas para o painel. Foco visível com `outline-focus` nas abas e no painel.
- Cada captura tem texto alternativo que descreve o que a tela mostra (números, nomes, estado), não "captura de tela"; a legenda visível fica em `<figcaption>`. A versão do outro tema fica com `display: none`, fora da árvore de acessibilidade.
- Celular: as abas rolam na horizontal dentro da seção, sem rolagem horizontal da página em 320 px; alvos com 44 px de altura. Transição com `motion-reduce:`.
- axe sem violações no componente (`a11y.test.tsx`); a página inicial já está no `a11y.spec.ts` (claro e escuro, desktop e celular).

## Página inicial: valores (15/11/2026)

- Os quatro valores são uma lista (`<ul>`) com títulos `<h3>` sob o `<h2>` da seção; ícones decorativos (`aria-hidden`), o texto carrega o sentido. O destaque da diversão é só visual (faixa e tamanho), sem depender de cor.
- "Ver a metodologia" é um link âncora para a seção da metodologia, com texto que diz o destino. 320 px sem rolagem horizontal, temas claro e escuro conferidos.

## Encontro: sugestão de mesas (15/11/2026)

- Site: `<section>` com `<h2>`; mesas numa lista, cada uma com `<h3>` ("Mesa 1") e os nomes em lista; "N duplas que nunca jogaram juntas" em texto. "Sortear de novo" é `<button type="button">` com ícone decorativo e anuncia "Nova sugestão de mesas." numa região `role="status"`.
- App: cartão com cabeçalhos (`accessibilityRole="header"`), nomes em texto e o aviso do novo sorteio em `accessibilityLiveRegion="polite"`.
- axe sem violações no componente (`a11y.test.tsx`).

## Painel: com quem jogar (15/11/2026)

- Site: `<section>` com `<h2>`, lista `<ul>`; o nome é link para o perfil (texto do link = nome); "vai no próximo encontro" em texto, não só cor; ícone decorativo ao lado do texto também em 320 px.
- App: cada linha é um link (`accessibilityRole="link"`, alvo de 44 pt) com o texto completo, incluindo "vai no próximo encontro", no nome acessível.

## Grupo: quem anda sumido (15/11/2026)

- Site: só para dono e admins. `<table>` com `<caption>` (oculta visualmente), `th scope="col"` e o nome em `th scope="row"`; "Sem aparecer há N semanas" em texto com ícone decorativo (não só cor). "Chamar" tem nome com contexto ("Chamar Bia para o próximo encontro", contém o texto visível); depois do envio vira "Chamado" desabilitado e o aviso vai para `role="status"`. Erros em `FormError`. Em 320 px a tabela cabe sem rolagem horizontal.
- App: cartão para dono e admins com cabeçalho, linhas em texto e o mesmo nome acessível nos botões; aviso em região viva.
- O botão só aparece para quem ainda não confirmou o próximo encontro (e nunca para você).
- axe sem violações no componente (`a11y.test.tsx`).

## Guia do primeiro acesso (15/11/2026)

- Site (`/boas-vindas`): um `<h1>` por passo, que recebe o foco ao abrir (o leitor de tela anuncia o passo novo); "Passo N de 3" em texto; "Pular o guia" sempre visível como `<button>`; "Continuar" e "Pular este passo" como links; formulários reaproveitados (já auditados). `generateMetadata` com título e `noindex`. Conferido em 1280 e 320 px, sem rolagem horizontal; no E2E de acessibilidade entram os quatro passos.
- App: título com `accessibilityRole="header"`, passo em texto, "Pular o guia" em todas as telas e aviso de disponibilidade salva em região viva.
- Nunca bloqueia: sem rede, o app segue sem abrir o guia; pular grava a escolha e não pergunta de novo.

## App: oferta de avisos ao confirmar presença (15/11/2026)

- Cartão dentro do encontro (não é pop-up): título como cabeçalho, texto que explica o que chega, "Ligar avisos" e "Agora não" como botões com nome; o pedido de permissão do sistema só vem depois de a pessoa tocar em "Ligar avisos". Resultado em região viva; negado no sistema vira alerta com "Abrir configurações do celular".

## Dicas nas telas densas (15/11/2026)

- Site: `<section>` com título "Dica" (`<h2>`), texto e "Entendi" como `<button>` com nome "Entendi, dispensar a dica" (contém o texto visível). Não é modal, não rouba o foco ao aparecer e não some sozinha; ao dispensar, o foco vai para o conteúdo principal. Ícone decorativo. axe sem violações (`a11y.test.tsx`).
- App: o mesmo cartão com cabeçalho e o mesmo nome acessível no botão; sem rede, não aparece (nunca atrapalha a tela).

## Design system: datas e horários (15/11/2026)

- Site: `DateField` (React Aria `DatePicker`) com dia, mês e ano como `spinbutton` nomeados, no idioma do site (ordem e nomes vindos do `I18nProvider`), e um botão "{rótulo}: escolher data" que abre o calendário em popover; dias fora de `min`/`max` com `aria-disabled`. `TimeField` com hora e minuto como `spinbutton` e −/+ de 30 min com nome de contexto ("Das: mais 30 minutos (agora 19:00)"). `DateTimeField` é um `<fieldset>` com `<legend>`. Substituem os 10 campos nativos (`date`, `time`, `datetime-local`), que cada navegador desenhava de um jeito (o do iPad saía desalinhado). axe sem violações; E2E digita a data nos segmentos.
- App: `DateField` como campo-botão com a data por extenso no nome acessível; o calendário abre numa folha com cabeçalho, mês anterior/próximo nomeados, mês anunciado em região viva e cada dia como botão com o nome completo (fora do limite desabilitado). `TimeField` com −/+ nomeados e o valor em região viva. Substituem os dias em botões e as datas digitadas das temporadas.

## Dicas: botão de informação (15/11/2026)

- A dica deixou de sumir de vez: um botão ⓘ ao lado do título (site) ou no topo da seção (app) abre e fecha a dica (`aria-expanded`, `aria-controls`; nome "Dica sobre esta tela" e a mesma dica visível no `title`). Na primeira vez ela vem aberta, sem roubar o foco; "Entendi" fecha, grava que a pessoa já viu e devolve o foco ao ⓘ. Alvo de 40 px no site e 44 pt no app. Mais espaço entre o título e o quadro da dica.

## Convite do grupo mais enxuto (18/11/2026)

- O link de convite agora é um campo só de leitura com rótulo ("Link de convite") e o botão "Copiar link" ao lado (`CopyField`); o texto "Copiado!" é anunciado (`aria-live`). Focar o campo seleciona o link.
- "Baixar QR Code" fica logo abaixo do QR Code, no mesmo `figure`. Os botões de compartilhar não repetem o "Copiar link".

## Gráfico da metodologia na página inicial (18/11/2026)

- As seis partes da nota tinham cores parecidas (dois roxos e dois verdes quase iguais). Agora são seis tons distintos das três famílias da marca, alternando a família a cada parte, validados com o script de paleta (separação para daltonismo ΔE ≥ 12 entre vizinhas, tema claro). A barra é decorativa (`aria-hidden`): a lista ao lado traz os pontos e o nome de cada parte, na mesma ordem, então a cor não é a única pista.

## Seletor de idioma na página inicial (18/11/2026)

- "PT | EN" no topo é um `role="group"` ("Idioma") com dois botões `aria-pressed`. O nome acessível começa pelo texto visível ("PT — Português (Brasil)", WCAG 2.5.3) e cada botão tem `lang` do próprio idioma. Alvos com 24 px no mínimo e foco visível.
- Abaixo de 400 px o botão do topo usa o texto curto ("Entrar"/"Painel") e o ícone do seletor some, para não haver rolagem horizontal em 320 px. O menu de seções aparece só a partir de 1280 px, sem quebrar linha.
- Campos de data e hora: cada segmento (dia, mês, hora…) tem largura mínima de 24 px. Uma hora de um dígito ("9") deixava o alvo menor que 24 px (2.5.8), e o E2E só pegava isso em certas horas do dia.

## Análise mais enxuta e nota em outros formatos (18/11/2026)

- Funções das cartas, base de mana, comparação e mão inicial foram para "Mais detalhes da análise", um `<details>` fechado por padrão (com uma linha dizendo o que tem dentro). Os títulos `h2` das seções continuam iguais dentro dele.
- A nota de 60 e 40 cartas usa o mesmo componente de itens expansíveis (`aria-expanded`, explicação em texto); "Interação" lista as remoções e board wipes que contam.

## Admin: nomes levam ao perfil (18/11/2026)

- Na lista de contas do `/admin`, o nome de cada pessoa virou link sublinhado para o perfil (`/jogadores/:id`), que os admins da plataforma podem abrir mesmo sem dividir grupo.

## Compartilhar deck público (18/11/2026)

- "Compartilhar deck" é um `<details>` (fechado por padrão), só em decks públicos. Dentro: QR Code (`role="img"` com nome "QR Code do deck …") com "Baixar QR Code" logo abaixo, o link num `CopyField` com "Copiar link" ao lado, e WhatsApp/menu do celular. Conferido em 360 px (tema escuro) e 1100 px (claro), sem rolagem horizontal; componente no `deck-share.test.tsx` com axe.

## Central de notificações (18/11/2026)

- Site: o sino no topo é um link com nome que inclui o número ("Notificações: 2 novas", também como `title`; com dois-pontos, e não parênteses, para o axe reconhecer o número visível dentro do nome); o número visível é decorativo (`aria-hidden`). A página `/notificacoes` tem `h1`, lista de links com o texto completo, a data em `<time>` e o selo "Nova" em texto (não só cor). Componente com axe em `notifications.test.tsx`; página no E2E de acessibilidade.
- App: o sino no cabeçalho do painel é um botão com o mesmo nome; cada notificação é um botão com o texto, a data e "Nova" no nome acessível.

## Janela de conquistas novas (18/11/2026)

- Site: `<dialog>` modal com `aria-labelledby` no título ("2 conquistas novas!"), aberto com `showModal()` (o foco vai para dentro; Esc e clique no fundo fecham, e o foco do navegador volta à página). Ícones decorativos; nome, descrição e data em texto. axe no `new-achievements.test.tsx`.
- App: `Modal` transparente com `accessibilityViewIsModal`, título como cabeçalho, cada conquista como um item acessível e o botão "Legal!"; o "voltar" do Android também fecha.
- Nos E2E, o seed marca todas as conquistas como vistas para a janela não cobrir outras telas; ela tem o próprio teste.

## Avisos do ArcanaKin (18/11/2026)

- `/admin`: formulário com rótulos (título, texto com dica associada por `aria-describedby`, público num `select`), status em `role="status"` e erros em `FormError`. "Publicar" e "Excluir" pedem confirmação em dois cliques; os botões repetidos levam o título do aviso em `sr-only`. Componente no `a11y.test.tsx`.
- Na central, o aviso mostra o título em destaque e o texto com as quebras de linha (`whitespace-pre-line`); no app, título e texto entram no nome acessível do item.

## Marcar notificação como lida (18/11/2026)

- Site: cada notificação não lida tem o botão "Marcar como lida" com o texto da notificação no nome acessível ("Marcar como lida: …", começando pelo texto visível); em telas estreitas o texto vira só ícone, com o mesmo nome e `title`. "Marcar todas como lidas" no topo, e a contagem ("1 não lida.") em `role="status"`.
- App: o item continua um botão (abrir marca como lida) e ganhou a ação de acessibilidade "Marcar como lida" (VoiceOver/TalkBack), além do botão visível.

## Conquistas em abas no perfil (18/11/2026)

- Site: abas do React Aria (`tablist`/`tab`/`tabpanel`, setas do teclado, `aria-selected`), "Em aberto (N)" selecionada por padrão; o número está no nome da aba. Aba vazia mostra uma frase (não fica em branco).
- App: as abas são o `Choices` do design system (`radiogroup` com nome "Conquistas"); cada conquista continua um item acessível com nome, descrição e situação.

## Rivalidades (19/11/2026)

- Painel: seção "Rivalidades" com `h2`, frases completas com o nome como link para o perfil (ícone decorativo). No app, cada linha é um link com a frase inteira como nome.
- Perfil de outra pessoa: o placar entre vocês em texto comum, abaixo do "membro desde".

## Boas-vindas a quem chega (19/11/2026)

- Painel: a frase de boas-vindas para quem entrou há menos de 30 dias é texto comum no destaque (pergaminho sobre a camada escura do destaque, o mesmo contraste do título), logo abaixo do `h1`.
- Resumo da noite (`/resumo` e e-mail): "Primeira partida com o grupo: …" em texto, com os nomes numa lista natural ("Caio e Duda").

## "Editar deck" em janela (19/11/2026)

- Botão "Editar deck" (`aria-haspopup="dialog"`) no canto do topo da página do deck, só para o dono. Abre um `<dialog>` modal com título associado; Esc, clique no fundo e o botão "Fechar" (ícone com nome e `title`) fecham, e o foco volta ao botão. Salvar fecha a janela e atualiza a página.
- "Remover deck" saiu do topo e foi para a "Zona de perigo" dentro da janela (seção com título e explicação), com a confirmação em dois cliques; o nome acessível do primeiro clique traz o nome do deck.

## Recordes e a cara do grupo (19/11/2026)

- `/grupo/recordes`: `h1`, duas seções com `h2`; cada recorde com título e frase completa (quem, o quê, em qual encontro e quando), com links para o perfil e o encontro; ícones decorativos. As cores aparecem com o símbolo de mana (decorativo) **e** o nome por extenso com a porcentagem — cor não é a única pista. Página no E2E de acessibilidade.
- App: tela com cada recorde como item acessível (título e frase).

## Admin: decks de qualquer pessoa e contagens (19/11/2026)

- Deck aberto por admin sem ser visível para ele: aviso em texto no topo (`role="note"`), com ícone decorativo.
- `/admin`: "Decks" e "Cartas na coleção" entram na lista de dados de cada conta (`dl` com `dt`/`dd`, como os outros).

## Retrospectiva do mês (19/11/2026)

- `/retrospectiva/<grupo>/<mês>` (pública, como o resumo da noite): `main#conteudo`, um `h1` com o mês, seções com `h2` (feitos do mês, duelo, compartilhar). "Recorde do grupo" é texto num selo, não só cor; ícone do destaque decorativo. Página no E2E de acessibilidade (sem login).
- Aviso no sino com texto completo; no app, o aviso e o botão na tela do grupo abrem a página no navegador.

## Design system, fase 3: `Select` (19/11/2026)

- Site: os 30 `<select>` nativos viraram o `Select` do React Aria. Botão com o valor e o rótulo no nome, lista (`listbox`) em popover, setas, digitar para achar, Esc fecha e o foco volta ao botão; opção desabilitada com `aria-disabled`; descrição e erro ligados ao campo; alvo de 40 px, a mesma altura dos campos e botões do site. Nos filtros `GET` (ranking e histórico), o valor vai num campo oculto com `name`. Para quem já tinha rótulo visível só em outro lugar (custo máximo das funções), o nome acessível completo continua no campo (`hideLabel`).
- App: o tipo de jogo (13 opções) no ranking, no grupo e no deck saiu dos chips para o `Select`: campo-botão com "rótulo: valor", folha com as opções como botões com estado `selected`.
- Componente no teste de acessibilidade (axe) e testes de unidade do teclado e do envio em formulário.

## Design system, fase 3: `Checkbox`, `Switch` e `Stat` (19/11/2026)

- Site: os 11 checkboxes nativos viraram o `Checkbox` do React Aria. Caixa própria com borda de contraste ≥ 3:1 e ✓ ao marcar, rótulo clicável, foco visível na caixa, dica ligada por `aria-describedby` (inclusive a contagem de jogadores no registro de partida). `Switch` (papel `switch`) para configurações de efeito imediato.
- App: os 9 "botões-checkbox" viraram o `Checkbox` do design system (papel `checkbox`, estado `checked`) e ganharam um ✓ visível quando marcados, porque antes só a cor mudava (WCAG 1.4.1). O nome acessível fica sem o ✓. Os 2 `Switch` (e-mail e notificações no celular) usam o mesmo componente, com rótulo e dica.
- `Stat` (número com rótulo): no site, par `dt`/`dd` dentro de `dl`; no app, um item acessível lido como "rótulo: valor, dica". Substituiu as cópias do painel e do perfil.
- `Select` do site: altura (40 px), fonte e espaço do rótulo iguais aos do `input` e dos `btn*`, para alinhar lado a lado com eles (antes ficava mais alto que os botões de visualização da coleção).
- Coleção (galeria): o selo "✦ Foil" foi para cima da imagem (`aria-hidden`, como o "×N"), e o "Foil" passou a fazer parte do nome do botão da carta, para quem usa leitor de tela.
- Componentes no teste axe, com testes de teclado/clique e da descrição.

## Torneios do grupo no site (19/11/2026)

- `/torneios`, `/torneios/novo` e `/torneios/<id>` no E2E de acessibilidade (o seed tem um torneio de Modern em andamento, com mesa sem resultado, mesa registrada e classificação).
- Página do torneio: um `h1`, seções com `h2` (`aria-labelledby`) para inscrições, cada rodada, classificação, linha do tempo e organização; mesas com `h3`. Classificação numa `table` com `th scope="col"` e o nome em `th scope="row"`; os critérios de desempate explicados em texto logo abaixo.
- Resultado da mesa: no pod, um grupo de rádio "Quem venceu a mesa N" (com "Empate"); no par, um campo numérico por inscrição ("Jogos vencidos por …"). O botão "Salvar resultado" leva a mesa no nome (`sr-only`), e a confirmação vem num `role="status"`.
- Tirar inscrição e apagar o torneio em dois cliques (padrão do projeto), com o nome de quem sai no botão.

## Torneios no app e avisos de rodada (19/11/2026)

- App: lista, novo torneio e página do torneio. Cada torneio da lista é um botão com nome completo (nome, formato, inscrições e situação). Na mesa, a linha de resultado tem `accessibilityLiveRegion` ("Aguardando…" vira o resultado). A classificação é uma lista de itens acessíveis lidos como "1º Ana: 3 pontos (1-0-0). OMW … GW … OGW …". Tirar inscrição e apagar usam o `ConfirmButton` (dois toques, com o nome no rótulo). "Corrigir resultado" abre o formulário só quando pedido, com a mesa no nome.
- Sino (site e app): aviso de torneio com texto completo ("Copa: rodada 2 começou. Sua mesa é a 3.", bye ou encerramento) e link para o torneio.

## Troca de página com retorno imediato (19/11/2026)

- Área logada com `loading.tsx`: ao trocar de página, aparece na hora um esqueleto (título e cartões cinza, decorativos, `aria-hidden`), com `aria-busy` e "Carregando…" numa região de status para leitores de tela. O pulso respeita `motion-reduce`.
- Menu principal: o item tocado fica destacado e ganha um ponto pulsando (decorativo) até a página chegar (`useLinkStatus`). O `aria-current="page"` continua só na página real. As cores do menu saíram das escalas (`ink-*`) para os tokens por função.
- E2E de acessibilidade: espera o esqueleto sumir e as animações de entrada terminarem antes de medir o contraste (antes, às vezes media no meio do esmaecimento).

## Modo mesa a partir da mesa do torneio (19/11/2026)

- Página do torneio (site e app): "Abrir no modo mesa" (com a mesa no nome acessível) nas mesas de pod ou de melhor de 1 ainda sem resultado. No modo mesa, a introdução diz de qual torneio e mesa se trata; o formato fica travado (campo desabilitado) e a escolha de jogadores não aparece (só a ordem e os decks).
- Formulário de placar (par): os campos de jogos vencidos ficam um abaixo do outro (lado a lado, estouravam o cartão da mesa em meia largura); as mesas da rodada ficam com a altura do próprio conteúdo.
- A página do torneio deixou de usar as seções empilhadas ao rolar: com formulários de altura variável, a seção de baixo cobria o botão "Salvar resultado" (o E2E acusou).
- "Veja por dentro" ganhou a aba "Torneio" (texto alternativo descreve a rodada mostrada).

## Perfis de loja (19/11/2026)

- Perfil público (`/lojas/<loja>`), gerenciar (`/lojas/<loja>/gerenciar`) e o convite (`/loja/convite/<token>`) no E2E de acessibilidade, claro e escuro, desktop e celular (o seed tem uma loja verificada com endereço e um convite pendente).
- Perfil público: um `h1` com o nome, seções com `h2`; as iniciais da loja são decorativas; o selo "Loja verificada" é texto (não só cor). Links de contato abrem em nova aba com o aviso `sr-only`; o mapa é complementar (endereço e rotas sempre em texto).
- Gerenciar: campos com rótulo e dica (`aria-describedby`); formatos como caixas de marcar do design system dentro de `fieldset`/`legend`; status de salvar e de convite em `role="status"`.
- "Tirar da equipe" e "Cancelar convite": o texto visível faz parte do nome acessível, com o contexto (nome ou e-mail) em `sr-only` (o axe acusou `label-content-name-mismatch` na primeira versão, com `aria-label` diferente do texto).
- `/admin`: o selo de verificada é um `Switch` (efeito imediato), com o nome da loja no rótulo; excluir em dois cliques.

## Eventos de loja (19/11/2026)

- Página pública do evento, visão da equipe e "Código de evento" no E2E de acessibilidade (o seed tem um evento com inscrição).
- Página pública: `h1` com o título; quando, vagas e lista de espera em texto; inscrição/desistência com o estado em `role="status"` e desistir em dois cliques. Os nomes de quem se inscreveu não aparecem (só a contagem).
- Equipe: o código do balcão em texto grande; cada inscrição com "Chegou" (caixa de marcar do design system, com o nome em `sr-only`, marcada na hora e desfeita se a API recusar) e "Tirar" em dois cliques (nome em `sr-only`); convidado com rótulo próprio.
- Código: campo com rótulo, letras maiúsculas e espaçadas (não depende de cor); erro em `FormError`.

## Torneio no evento de loja (19/11/2026)

- A página pública do evento com torneio em andamento entrou no E2E de acessibilidade (seed: a Bia e um convidado numa mesa).
- As mesas, a classificação e a linha do tempo vêm do mesmo componente do torneio do grupo (`TournamentLive`), com as mesmas garantias: `h2`/`h3`, linha de resultado em `role="status"`, tabela com `th` e rolagem com foco pelo teclado.
- Com o torneio começado, o cartão de vagas diz em texto que as inscrições fecharam (antes, oferecia "Entrar para se inscrever").

## Avisos de evento de loja (19/11/2026)

- Sino: "Abriu vaga em {evento}: você saiu da lista de espera e está inscrito.", com link para a página do evento (texto completo, como os outros avisos). Teste do sino cobre o texto e o link.
- O torneio de loja aberto pelo endereço de torneio (ex.: aviso de rodada) leva direto à página do evento, onde ele é acompanhado.

## Foto do perfil e logo da loja (19/11/2026)

- Site (`ImageUpload`): grupo com nome ("Foto do perfil"/"Logo da loja"); a imagem é decorativa (`alt=""`, o nome está ao lado) e, sem imagem, as iniciais ficam `aria-hidden`. "Escolher/Trocar foto" é um `<button>` que abre o seletor de arquivo (o `<input type="file">` fica fora da ordem de foco, com rótulo próprio); "Remover" usa a confirmação em dois cliques. Erro de tipo/tamanho em `role="alert"` antes de enviar; "Foto atualizada" em `role="status"`. Coberto pelo axe (`a11y.test.tsx`) e pelo teste do componente.
- App (`AvatarPicker`): seletor de imagens do sistema (já com recorte quadrado), "Remover foto" em dois toques (`ConfirmButton`), resultado em região viva; imagem e iniciais escondidas do leitor de tela.
- App: o logo aparece na tela da loja, decorativo (o nome vem logo abaixo).

## Eventos de loja no app (19/11/2026)

- Conta → "Eventos de loja": os meus próximos eventos (cada um um botão com nome completo: evento, loja, data e situação) e o código do balcão (campo com rótulo; erro em `alert`).
- Evento: tipo, formato, data, vagas em texto; situação da inscrição em região viva; desistir com `ConfirmButton` (dois toques, com o nome do evento); com o torneio começado, "Acompanhar o torneio" abre a tela de torneio (que agora aceita torneio de loja).
- Loja: contatos e "Como chegar" como botões com a dica "Abre fora do app"; selo de verificada em texto (✓ + "Loja verificada").
- Aviso de vaga no sino do app, com o texto completo e indo para o evento.
- Telas conferidas com `tsc` e lint; não houve captura de tela do app (vale testar no Expo Go).

## Top cut nos torneios (19/11/2026)

- Campo "Top cut" (Select do design system, com descrição de como funciona) na criação do torneio e no início do torneio de loja; no app, `Choices`. Coberto pelo axe (`a11y.test.tsx`).
- Rodadas do top com título próprio ("Top 8 · Semifinal"), mantendo a hierarquia de títulos; a classificação vira "Classificação do suíço".
- Campeão em destaque com texto completo ("Campeão: …") em região de status, com o ícone decorativo; no app, região viva.
- O botão de quem organiza diz o que vai acontecer ("Começar o top 8", "Próxima fase do top", "Encerrar o torneio").

## Conquistas de torneio (19/11/2026)

- Três conquistas novas (estreia em torneio, top cut e campeão de torneio) usam os mesmos componentes das outras: nome e descrição em texto, ícone decorativo do mapa `Icons` (`events`, `ranking`, `champion`) e progresso em texto. Nada novo de interface.

## Torneio público (19/11/2026)

- `/torneio/[id]`: página fora da área logada, com `<main id="conteudo">`, um `<h1>` (nome do torneio), o selo "Ao vivo" em texto e a explicação de que a página se atualiza a cada 30 segundos (WCAG 2.2.2: a atualização é avisada, curta e só com a aba visível; nada se move sozinho na tela além do conteúdo novo). Reaproveita `TournamentLive` sem formulários (visitante não registra).
- Na página do torneio do grupo, seção "Link público" com `CopyField` (rótulo próprio) e os botões de compartilhar.
- Rota nova no `a11y.spec.ts` (claro/escuro, desktop/celular).

## Estruturas de torneio (19/11/2026)

- Campo "Estrutura" (Select do design system, com a explicação de cada estrutura na descrição), só quando há escolha (mesas de par); ao trocar, os campos que não valem (rodadas, top cut) somem em vez de ficarem desabilitados sem explicação. No app, `Choices`. Coberto pelo axe (`a11y.test.tsx`).
- Na eliminação simples, cada rodada tem o nome da fase quando faz sentido ("Quartas de final", "Semifinal", "Final") e a classificação por pontos não aparece (a chave decide); o campeão segue em destaque, em texto.

## Página do grupo com modais (19/11/2026)

- `ModalButton`: `<dialog>` modal nativo aberto por um `<button aria-haspopup="dialog">`, com título (`aria-labelledby`), botão "Fechar" com nome, Esc e clique no fundo; o foco volta para o botão ao fechar. Usado no convite, nas configurações do grupo e em "Adicionar local" (que fecha sozinho ao salvar). Teste do componente cobre título, conteúdo, fechar e o foco.
- O formulário de local no modal mantém o título acessível (`sr-only`) para não repetir o título do modal na tela.
- Recordes e a cara do grupo agora são seções `<h2>` da página do grupo (sem pular níveis); `/grupo/recordes` só redireciona.
- Fotos dos membros são decorativas (`alt=""`; o nome está ao lado).

## Cidade da loja e o que ela oferece (19/11/2026)

- `CityPicker`: campo com rótulo visível no padrão ARIA "combobox" com lista (como a busca de endereço): setas, Enter e Esc; cada sugestão diz cidade e UF ("Curitiba, PR"); a dica explica que vale só o que se escolhe da lista; sair sem escolher volta para a cidade que valia. Coberto pelo axe (`a11y.test.tsx`) e pelo teste do componente.
- "O que a loja oferece": quatro `Checkbox` num `fieldset` com `legend` e dica; na página pública, lista em texto.
- No `/admin`, loja antiga sem município aparece com "cidade a confirmar" em texto.

## Lojas e eventos (descoberta, 20/11/2026)

- `/lojas` e `/lojas/em/<uf>/<cidade>`: páginas públicas com `<main id="conteudo">`, um `<h1>` com a cidade, seções `<h2>` "Próximos eventos" e "Lojas".
- Cidade pelo `CityPicker` (combobox). "Usar minha localização" é um `<button>`; o resultado (procurando, ordenado pela localização, ou o erro de permissão) sai em texto numa região `role="status"`.
- Filtros (formato, tipo de evento, o que a loja oferece) são botões com `aria-pressed`, agrupados com `role="group"` e nome.
- "Baixar para a agenda" e "Google Agenda" repetem em cada evento: o nome acessível leva o título do evento (`sr-only`), e o do Google avisa a nova aba.
- Rotas novas no `a11y.spec.ts`.

## Lojas e eventos no app e cidade no perfil (20/11/2026)

- App, Conta → "Lojas e eventos": campo de cidade com rótulo e dica; as sugestões são botões com "Cidade, UF"; "Usar minha localização" é um botão e o resultado sai em região viva; eventos e lojas são botões com nome completo (título, data, loja, distância); "Adicionar à agenda" leva o título do evento no nome e avisa que abre fora do app.
- Site, Configurações: "Sua cidade" pelo `CityPicker`, com dica explicando que é opcional e para que serve.

## Integração do grupo, lacunas da entrega 2 (20/11/2026)

- Push do resumo da noite: "Primeira partida com o grupo: …" no texto (o push é lido inteiro pelo leitor de tela do sistema).
- App, perfil de outra pessoa: placar entre vocês em texto, num cartão (sem depender de cor).

## Seguir loja e avisos para quem segue (20/11/2026)

- "Seguir loja": botão liga/desliga com `aria-pressed` (o nome não muda); o resultado sai em `role="status"`. Sem conta, link "Entre para seguir". No app, `accessibilityState.selected` e região viva.
- Seção "Quem segue a loja" (equipe): contagem em texto; aviso num `<textarea>` com rótulo, dica e contador de caracteres ligados por `aria-describedby`; "Aviso enviado para N pessoas" em `role="status"`; erros (ex.: limite de 3 por semana) em `FormError`.
- Sino (site e app): "{loja} marcou {evento} ({data})" e "{loja}: {aviso}", com link para o evento ou a loja. Coberto pelo axe (`a11y.test.tsx`), pelos testes dos componentes e pelo E2E `seguidores.spec.ts`.

## Eliminação dupla (20/11/2026)

- Opção nova no campo "Estrutura" (com a explicação na descrição do Select; no app, `Choices`).
- Cada mesa diz em texto de qual chave é ("Chave dos vencedores" / "Chave dos perdedores"), sem depender de cor; a rodada da grande final tem o título "Grande final"; as outras, "Rodada N" (o total não é conhecido de antemão).

## Página do grupo no celular (20/11/2026)

- Membros: no celular, "Gerenciar" mostra só o ícone (engrenagem e seta); o texto continua para
  leitores de tela ("Gerenciar (nome)", `sm:not-sr-only` a partir de telas médias) e o alvo segue com
  mais de 24 px. O nome ocupa o espaço que sobra, e o botão não pula para outra linha.
- Locais: "Como chegar (local)" é um disclosure (`aria-expanded`, `aria-controls`) que mostra os
  quatro apps de mapa; "Editar" e "Remover" ficam menores, na mesma linha, e no celular só com o
  ícone (o nome acessível continua "Editar (local)" e "Remover (local)"). No encontro e na loja,
  as rotas continuam à vista.

## Páginas públicas com saída (25/11/2026)

- `PublicTopBar` (lojas, eventos de loja, convite de loja, torneio, resumo e retrospectiva): um
  `<nav aria-label="Navegação">` com o logo e "Voltar ao painel" (com conta) ou "Entrar" (sem conta).
  No site instalado como app não há o botão de voltar do navegador, e essas páginas não têm o menu.
- Busca de lojas: "Usar minha localização" fica ao lado do campo de cidade (abaixo dele no celular), e a
  dica vem depois dos dois (`aria-describedby` continua no campo).

## Deck do zero e rascunho (25/11/2026)

- `/decks/novo`: campos com rótulo, a busca do comandante é a mesma combobox ARIA do editor, e
  "Começar como rascunho" é um `Checkbox` com descrição (o que muda para a coleção e o grupo).
- Selo "Rascunho" com texto e ícone (não só cor), no mesmo formato do selo de visibilidade.
- Publicar: depois de publicar, a página recarrega sem o aviso do rascunho e anuncia "Deck publicado"
  numa região `role="status"` (a confirmação vem pelo endereço, para não se perder no recarregamento).

## Rascunho e coleção (25/11/2026)

- Selo da coleção sobre a carta (canto inferior direito, o único livre: quantidade, foil e proxy já
  ocupam os outros), com ícone e número; o texto "N livres na coleção" vai em `sr-only` na legenda da
  carta e aparece por extenso no modo lista.
- Publicar com cartas da coleção abre um `<dialog>` (`ModalButton`): cada carta é um `Choices`
  (radiogroup com nome da carta e descrição da edição do deck) e, em "Usar a da coleção", um `Select`
  com as edições livres. O padrão é usar a da coleção.

## Menu "Opções do deck" (25/11/2026)

- `Menu` do React Aria (`MenuTrigger` + `Popover`): botão com `aria-haspopup`, setas, Home/End,
  Esc, foco de volta ao botão. Itens com texto e ícone decorativo; os que abrem janela têm "…".
- "Baixar .txt" é um item com `href` (o servidor responde como anexo).
- Editar, imprimir e colar lista abrem `<dialog>` (`Modal` controlado): título, "Fechar", Esc e clique
  fora fecham, e o foco volta ao botão do menu. Os resultados (lista copiada, deck atualizado) são
  anunciados numa região `role="status"` ao lado do menu.

## Aprender a jogar (25/11/2026)

- `/aprender`: lista ordenada (`<ol>`) de links; o número da lição e o "Concluída" estão em texto
  (o círculo com o número ou o visto é decorativo), e o progresso aparece por extenso ("3 de 7
  lições concluídas"); a barra é `aria-hidden`.
- Lição: um `<h1>`, uma seção com `<h2>` por tópico; símbolos de mana no texto são decorativos e
  levam o nome por extenso em `sr-only` (`ManaText`). Cartas de exemplo em `figure` com o nome no
  `figcaption` (imagem com `alt=""`, sem repetir o nome).
- "Marcar como concluída" é um botão de alternar (`aria-pressed`) com resultado em `role="status"`.
  Anterior/próxima numa `<nav>` com rótulo, e o texto "Anterior:/Próxima:" em `sr-only`.
- Links para as regras oficiais avisam que abrem em nova aba.

## Glossário (25/11/2026)

- Busca com `<label>` e o total encontrado anunciado (`role="status"`, ligado ao campo por
  `aria-describedby`). A lista é uma `<dl>` (termo/definição); o nome no outro idioma leva `lang`.
- No modo mesa, abre num diálogo pelo menu do centro, como os outros diálogos da mesa, e sem links
  que tirariam a pessoa da partida.

## Dano de comandante com parceiros (25/11/2026)

- Uma linha (stepper) por comandante, com o nome do comandante no rótulo ("De Ana — Thrasios") ou
  a ordem ("De Ana — 2º comandante") quando o deck não é conhecido.
- "Dois comandantes (parceiros)" é um botão de alternar (`aria-pressed` no site; `switch` com
  `checked` no app), com uma explicação em texto logo abaixo.

## Testar a mão inicial (25/11/2026, restaurado)

- Botão "Sortear mão inicial" no canto da seção "Mão inicial" (análise), que abre o teste num
  `<dialog>` (`ModalButton`, foco volta ao botão). O resultado (cartas, terrenos, mulligans) é
  anunciado numa região `role="status"`.
- No mulligan, cada carta vira um botão de alternar (`aria-pressed`) com nome "Pôr {carta} no fundo";
  "Manter" fica desabilitado até escolher a quantidade certa, e "Comprar carta" também enquanto a
  escolha não termina. O selo "Fundo" sobre a carta repete a informação em texto.
- Fora do mulligan, cada carta é uma `figure` com o nome em `figcaption` (a imagem é decorativa).

## Visibilidade do rascunho (25/11/2026)

- Em "Editar deck", o rascunho mostra "Privado" marcado e as três opções desabilitadas, com o
  motivo em texto na descrição do radiogroup.
- "Publicar deck" abre sempre a janela; o primeiro campo é o radiogroup "Quem vê o deck depois de
  publicado" (padrão: Grupo), depois as cartas da coleção, quando houver.

## Análise do deck em abas (25/11/2026)

- `PillTabs` (`components/ds/tabs.tsx`, React Aria): `tablist` com rótulo "Partes da análise",
  setas trocam de aba e Tab entra no painel; o mesmo visual das abas de conquistas do perfil.
- O número de problemas da validação na aba "Visão geral" é decorativo; o texto ("2 problemas na
  validação") vai em `sr-only` dentro da aba.
- A aba escolhida fica no endereço (`?aba=mao`) sem rolar a página; links e a ajuda abrem direto
  nela.

## Identidade de cor no editor (25/11/2026)

- Aviso "Fora da identidade" abaixo da carta (galeria) e na linha (lista): ícone, texto e os
  símbolos das cores com o nome por extenso (`ManaText`), sem depender só da cor.
- "Adicionar carta": o filtro "Só cartas da identidade de …" é um checkbox com rótulo; o aviso antes
  de adicionar fica numa região `aria-live="polite"` e o botão principal muda o texto para
  "Adicionar mesmo assim". "Adicionar ao Talvez" é um botão com texto.
- Validação: "Mover para Talvez" e "Remover" com nome em contexto ("Remover Lightning Bolt do
  deck"); remover pede dois cliques.

## Desafios guiados (25/11/2026)

- A mesa do desafio tem duas regiões com nome ("Oponente", "Você"), vida em texto e cartas em
  `figure` com nome e estado ("virada", "atacando") no `figcaption`; a imagem é decorativa.
- As respostas são um radiogroup com a pergunta como rótulo; "Responder" fica desabilitado até
  escolher. O resultado ("Certo!" / "Ainda não.", com ícone e texto) e os comentários aparecem numa
  região `role="status"`.

## Primeira mesa (25/11/2026)

- Convite: bloco "Nunca jogou Magic?" como `section` com título (`h2`) e link com texto.
- Página do grupo: o selo "Pronto para a primeira mesa" tem ícone decorativo e texto, dentro do item
  do membro.

## Leitura de cartas pela câmera (26/11/2026, atrás da flag `card-scanner`)

- "Ler pela câmera" abre um `<dialog>` modal (o foco volta ao botão e a câmera desliga ao
  fechar). O vídeo tem nome ("Imagem da câmera"); a moldura é decorativa.
- "Ler carta" e "Tirar foto" são botões com texto (o campo de arquivo fica escondido e fora do Tab).
  O andamento e o resultado ("Achei: …", "Não reconheci…") são anunciados em `role="status"`; câmera
  negada vira `role="alert"` com o caminho alternativo ("Tirar foto").
- A lista de cartas lidas tem título com a contagem; cada carta tem foil (checkbox com o nome da
  carta), "Trocar edição" (o seletor de edições) e "Remover {carta} da lista". Nada é gravado sem
  "Adicionar N cartas". Digitar o nome continua disponível ao lado.
- Leitura contínua (26/11/2026): ligada por padrão; é um botão de alternar ("Leitura contínua",
  `aria-pressed`). Ela só anuncia em `role="status"` quando uma carta nova entra na lista (nada de
  avisos a cada volta). "Ler carta" continua para quem prefere ler uma por vez.
- Tela cheia e etapas da leitura (26/11/2026): no celular o `<dialog>` ocupa a tela toda (sem caixa),
  com o título e "Fechar" por cima da câmera e os controles numa faixa embaixo; a lista abre por um
  botão "Ver lista" com `aria-expanded`. No desktop continua uma janela (fundo clicável fecha; Esc
  sempre). A moldura muda com a etapa: branca ("Aponte para uma carta"), **roxa** com brilho
  pulsando enquanto lê ("Lendo… segure firme"), dourada quando a carta entra ("Pronto! Pode trocar
  de carta"). A cor nunca é a única pista: cada etapa tem um aviso escrito com ícone sobre o vídeo
  (`aria-hidden`, porque o mesmo texto vai para `role="status"` só na mudança de etapa). O pulso
  para com "reduzir movimento". O botão desabilitado deixou de ser a única indicação de leitura.

## Campos com 16 px em telas de toque (26/11/2026)

- No iOS, campo com fonte menor que 16 px faz o navegador dar zoom ao receber o foco, e o zoom fica
  (a página passa a ser cortada à direita). Em `@media (pointer: coarse)`, todo campo de texto,
  seleção e área de texto tem 16 px (regra global em `globals.css`, fora das camadas do Tailwind).
- O zoom da página **continua permitido** (sem `maximum-scale` nem `user-scalable=no`, WCAG 1.4.4).
- E2E `campos-celular.spec.ts` confere o tamanho no projeto de celular.

## Custos da plataforma no `/admin` (26/11/2026)

- Seção com `aria-labelledby`; os números do mês são texto (sem gráfico), e os últimos meses estão
  numa `<table>` com legenda e `<th scope>`.
- Formulário com rótulo em todos os campos (seleções do design system, mês com `type="month"`,
  valores com `inputMode="decimal"`); a cotação tem dica ligada por `aria-describedby`. Erros em
  `FormError`, confirmações em `role="status"`.
- "Apagar" em dois cliques, com o serviço e o mês no nome acessível. axe no componente e no E2E do
  `/admin` (claro/escuro).

## App: brilho de foil (26/11/2026)

- Decorativo e escondido dos leitores de tela; o "Foil" já está no nome da carta e no selo.
- Com "reduzir movimento" ligado no aparelho (`AccessibilityInfo`), a faixa fica parada.
- Sem piscar: um movimento lento (9–13 s por volta) e uma variação de opacidade suave (75–100%).

## Admin em abas e aba "Atividade" (26/11/2026)

- Abas no padrão ARIA (React Aria `PillTabs`), com a aba no endereço (`?aba=`); axe em cada aba.
- Filtros da atividade num formulário GET comum (funciona sem JavaScript): rótulos em todos os campos,
  `select` nativo com a classe `select`, botões "Filtrar" e "Limpar filtros" com texto.
- Lista com nome (`aria-label`), horário em `<time>`, paginação num `<nav>` com nome; vazio com o
  `EmptyState`.

## Mesa de testes solo (26/11/2026)

- Tudo por botões e menus (React Aria `Menu`): cada carta é um botão "Ações: {carta}, virada,
  ficha…" que abre as ações; nada depende de arrastar.
- Zonas são `<section>` com título e a contagem; a barra do turno tem nome; vida com botões
  "Perder/Ganhar 1 de vida". Cada ação é anunciada em `role="status"` ("Forest virada.", "Turno 2:
  tudo desvirado e 1 carta comprada.").
- Carta virada: além da rotação (sem animação com "reduzir movimento"), o estado vai no nome.
- "Procurar no grimório" numa janela (`Modal`), com filtro rotulado e botões com o nome da carta.
- axe no componente e na página (claro/escuro, desktop/celular).
- Mesa de testes e o glossário (26/11/2026): "?" ao lado dos termos é um botão com nome ("O que é
  Cemitério?") e `aria-expanded`, que mostra a definição logo abaixo (sem janela). "Ver carta" abre
  numa janela; os links "Ver no glossário" levam o termo no nome (`sr-only`). Os avisos da trilha
  são texto comum com "Entendi" (dispensados neste aparelho), sem roubar o foco.

## Revisão de design da web (26/11/2026)

- **Movimento:** botões sobem 1px no hover e afundam no clique; cartões com link sobem 2px. Tudo só com `prefers-reduced-motion: no-preference` (e o hover só em `hover: hover`). A entrada do topo da página inicial (esmaecer + subir 16px, uma vez) também é `motion-safe`. O E2E de acessibilidade espera as animações finitas terminarem antes do axe (contraste medido no estado final), nas páginas públicas e logadas.
- **Fundo animado (fluxo de mana):** no desktop fica só nas margens (máscara sob a coluna do conteúdo); no tablet e no celular, mais discreto. Nunca passa por trás de texto de tabelas e formulários no desktop.
- **Abas do topo no celular:** degradê na borda que tem mais abas (pista de que a faixa rola) e a aba atual rola para a vista ao trocar de seção (só a faixa rola, não a página). O degradê é decorativo; as abas continuam todas no teclado e no leitor de tela.
- **Página inicial:** um `h1` (uma frase por linha), seções com `h2` e recursos com `h3`/`h4`. As telas reais do app têm texto alternativo descritivo (os de "Veja por dentro"); a do tema inativo fica `display: none`. FAQ com `<details>/<summary>` nativos (teclado: Enter/Espaço), ícone "+" decorativo. Metodologia em página própria (`/metodologia`, no axe claro/escuro, desktop/celular).
- **Encontro:** duas colunas no desktop (participantes, local e compartilhar à esquerda; partidas à direita), na mesma ordem do documento no celular, com quem vai primeiro. Participantes em lista com foto (decorativa, o nome vem ao lado) e a resposta em texto. "Editar encontro" virou `<details>` com o `h2` dentro do `<summary>`.
- **Ranking:** os três primeiros com medalha (ouro, prata, bronze) atrás do número, que continua escrito: a cor não é a única pista. "Nova temporada" recolhida em `<details>`.
- **Dica das telas:** fundo `surface-muted` sem borda forte, texto `fg` (contraste ≥ 4,5:1 nos dois temas), botão "Entendi" ao lado no desktop.
- **Ladrilhos de número (`Stat`):** fundo `canvas` dentro do cartão (`fg-muted` sobre `canvas` ≥ 4,5:1, testado nos tokens).

## Base visual no app (26/11/2026)

- Cartões com a sombra de repouso dos tokens (`elevation.rest` em `components/ui.tsx`); cantos pela escala dos tokens (`radius.control`, `radius.card`).
- Botões afundam 1 pt ao tocar (sem animação: só a posição no estado pressionado), além do esmaecer de antes; alvo continua ≥ 44 pt.
- Dica das telas compacta, fundo `surfaceMuted` sem borda forte (texto `fg`, AA nos dois temas).
- Encontro: participantes com foto (decorativa) e a resposta em texto; cada linha é um elemento acessível com "Nome, resposta"; quem vai primeiro.
- Ranking: os três primeiros com a medalha (ouro, prata, bronze) atrás do número, que continua escrito; número em Noite sobre o metal (contraste AA, o mesmo do pódio do site).

## Modo mesa: sorteio, "Saiu do jogo" e marcadores maiores (26/11/2026)

- Sortear quem começa fecha o menu (o foco volta ao botão do centro) e anuncia "Fulano começa" na região de status da mesa. O brilho de foil na área do sorteado é decorativo (`aria-hidden`), some em 5 s ou no primeiro toque na mesa, e fica parado com "reduzir movimento" (site e app).
- "Saiu do jogo" fica no fim das opções do jogador (depois do dano de comandante e dos marcadores, os mais usados): "Morreu" e "Concedeu" são botões de alternar (`aria-pressed` no site, `switch` no app), com uma explicação em texto; a área mostra o motivo escrito ("Morreu", "Concedeu").
- Dano de comandante e marcadores: rótulo em 16 px (antes 14), botões de − e + com 48 px (antes 40) e o número em 24 px; com o deck escolhido, o rótulo é só o nome do comandante, e os botões continuam com nome completo ("Aumentar Omnath, Locus of Mana").

## Modo mesa: cor da área (26/11/2026, atrás da flag `table-colors`)

- Nas opções do jogador, "Cor da sua área": 12 botões redondos de 44 px num `<fieldset>` com `<legend>` (no app, botões com estado `selected`). Cada cor tem nome ("Rosa", "Grafite"…), então a escolha não depende de enxergar a cor; a escolhida tem `aria-pressed` e um ✓.
- Todas as cores mantêm o texto branco da área com contraste ≥ 4,5:1 (teste em `packages/core/src/table/table.test.ts`).

## Mão inicial legível (26/11/2026)

- As cartas da mão viraram botões "Ampliar {carta}" que abrem a carta grande num `<dialog>` modal (nome da carta como nome acessível, imagem com `alt`, "Fechar", Esc e o fundo fecham; o foco volta para a carta).
- No mulligan, cada carta tem dois botões: "Pôr {carta} no fundo" (`aria-pressed`) e a lupa "Ampliar {carta}" (36 px, com dica no hover), para ler sem escolher.
- Cartas de 2 a 4 por linha (antes 7): o texto da carta fica legível sem zoom do navegador.

## App: base de mana e mão inicial no deck (27/11/2026)

- Duas seções novas na pilha do deck, com título (`header`): cada cor da base de mana é uma linha acessível com o nome da cor por extenso, as fontes, a meta e a fatia dos símbolos; o aviso "Faltam fontes" vem em texto (não só na cor). A mão inicial é texto (porcentagens), sem gráfico.

## App: estatísticas no ranking (27/11/2026)

- Abaixo da classificação, cartões com título (`header`): destaques (rótulo e valor lidos juntos), sequências (cada linha lida como "Fulano: sequência atual 2, melhor 4"), confronto direto em texto ("Ana 2 × 1 Caio"), decks mais jogados (botões de 44 pt que abrem o deck, com o nome e os números no rótulo) e comandantes. Sem gráficos: tudo em texto, com números tabulares.

## App: comparação e alternativas no deck (27/11/2026)

- "Comparação" é uma seção da pilha do deck com título; cada métrica é uma linha lida inteira ("Nota 80, média 72"); "Comuns nos outros decks" e "Escolhas próprias" têm título e explicação em texto.
- Em cada função, "Ver alternativas" é um botão com a função no nome acessível ("Ver alternativas (Ramp)") e estado `expanded`; o custo máximo é escolhido por chips; o resultado entra numa região viva (carregando, erro, lista).

## App: "Aprender a jogar" (27/11/2026)

- Lista com títulos por bloco; cada lição e desafio é um link com "Lição 2 de 6: título" no nome (e "Concluída" quando feito). Na lição, títulos por seção, símbolos de mana com nome por extenso (`ManaText`), cartas de exemplo com a imagem decorativa e o nome em texto. "Marcar como concluída" é um botão com estado `checked`.
- Desafio: a mesa em cartões com título (Oponente/Você, vida), as respostas num `radiogroup` (`Choices` vertical), "Responder" desabilitado sem escolha, e o resultado (certo/errado, a resposta certa e o porquê) numa região viva, com ícone e texto (a cor não é a única pista).

## App: glossário (27/11/2026)

- Campo de busca com rótulo; a contagem ("12 termos") é uma região viva. Cada termo mostra o nome no outro idioma e "palavra-chave" em texto; "Ver a lição" tem o termo no nome acessível. No menu do modo mesa, "Glossário" é um botão com estado `expanded` e a busca aparece no próprio menu (sem links para lições, que sairiam da partida).

## Página do grupo em abas e grupos nas configurações (27/11/2026)

- Página do grupo com as abas do sistema (`PillTabs`, padrão ARIA: setas trocam de aba): "Grupo" e "Locais", com a aba no endereço (`?aba=locais`). Sem grupo, não há abas: a página mostra criar e entrar.
- Em Configurações, a seção "Grupos" (`h2`, com âncora `#grupos`) tem "Criar grupo" e "Entrar em um grupo" (`h3`), com os mesmos formulários já auditados.

## Menu sem tremer (27/11/2026)

- Cada item do menu principal reserva a largura do texto em negrito com uma cópia invisível do rótulo (`aria-hidden`, então o leitor de tela lê o nome uma vez só); o ponto de carregamento fica sobreposto. O espaço da barra de rolagem fica sempre reservado (`scrollbar-gutter: stable`). Menos movimento inesperado na tela (WCAG 2.3.3, boa prática), sem mudar foco nem ordem.

## Diálogos aninhados e caixa de marcar (02/12/2026)

- `isOwnEvent` (`lib/own-close.ts`) no `onClose` dos `<dialog>`: cada diálogo só reage ao próprio `close`. O React repassa o `close` de um diálogo aninhado (mesmo em portal) aos de fora; fechar "Trocar edição" fechava a leitura pela câmera.
- `Checkbox` do design system repassa `aria-label`: as várias caixas "Foil" da lista da câmera têm nome com contexto ("Sol Ring é foil", WCAG 2.5.3, contém o rótulo visível). A caixa é `relative`, para o campo escondido do React Aria ficar dentro do rótulo (foco não rola a página).

## Dicas flutuantes (02/12/2026)

- Componente `HelpPopover` (`components/ds/help-popover.tsx`, popover do React Aria preso ao botão): as dicas ficam por cima do conteúdo em vez de empurrar a página.
- "?" dos termos da mesa de testes: `DialogTrigger` + `Dialog` com o nome do termo; Esc ou clique fora fecham e o foco volta ao "?" (E2E confere o foco e que a mesa não se mexe).
- ⓘ dos títulos (`TitleWithTip`): popover não modal, para a dica da primeira visita aparecer sem roubar o foco; continua uma região "Dica" com `aria-controls` no botão. Fechar por Esc devolve o foco ao ⓘ; fechar porque a página rolou não mexe no foco.
- Dica do ⓘ no site (02/12/2026): não abre mais sozinha na primeira visita. Flutuando, ela cobria botões da tela (ex.: "Sortear mão inicial" no deck). Dica nova: ponto dourado pulsando no ⓘ (`aria-hidden`, com `motion-reduce`) e o nome do botão vira "Dica sobre esta tela (nova)"; depois de "Entendi", volta a "Dica sobre esta tela".

## Telão do torneio (02/12/2026)

- `/torneio/<id>/telao`: um `<h1>` (nome do torneio), regiões com título ("Caminho do torneio", "Classificação", a mesa em destaque). A tabela de classificação tem `<th scope>`.
- A mesa em destaque troca a cada 8 s: botão "Pausar a troca de mesas" (`aria-pressed`), WCAG 2.2.2. A barra de progresso e os pontos são decorativos (`aria-hidden`); a posição aparece em texto ("1 de 2"). Sem `aria-live`: o telão é visual e não deve encher o leitor de tela a cada troca.
- Vencedor da mesa: dourado + ícone + "Venceu" (só para leitor de tela no caminho, visível no destaque); quem perdeu, riscado. Cor não é a única pista.
- Caminho das rodadas rola para o lado: região com foco pelo teclado. "Tela cheia" é opcional (falha em silêncio onde o navegador não deixa).
- Sempre no tema escuro (`data-scheme="dark"`, novo nos tokens: área que usa as cores escuras qualquer que seja o tema); axe nos dois temas.
