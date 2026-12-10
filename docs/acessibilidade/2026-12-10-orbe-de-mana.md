# Orbe de mana (indicador de espera) — 10/12/2026

O orbe de mana aparece:

- no app, no lugar do spinner (`Loading`) e no `ErrorState`;
- no site, no cálculo do Bracket Arcana (no lugar do hexágono), no selo de etapa do leitor de
  cartas, na janela da carta (carta e edições carregando) e na análise do deck (atualizando e
  buscando alternativas);
- nos dois, no cabeçalho das conquistas novas.

## Decisões

- **Decorativo.** O orbe é `aria-hidden` no site e `accessibilityElementsHidden` /
  `importantForAccessibility="no-hide-descendants"` no app. Quem diz o estado é o texto ao lado
  (região `role="status"` no site) ou o rótulo da tela de carregamento ("Carregando…") no app.
- **Análise do deck.** O orbe fica dentro do botão, no lugar do ícone de atualizar: canaliza
  enquanto atualiza (o botão diz "Atualizando…") e, no fim, dá o clarão ou vira brasa por 1,5 s
  antes de o ícone voltar. O resultado é anunciado em texto na região de status ("Análise
  atualizada" ou quais serviços faltaram).
- **Conquistas novas.** O selo do cabeçalho era decorativo e continua sendo: o título e a lista
  dizem tudo.
- **Cor não é a única pista.** Erro em brasa, "pronto" com clarão: o texto ao lado sempre diz a
  mesma coisa ("Não reconheci a carta…", "Achei: …"). No leitor, o ícone de etapa virou o orbe, e
  o texto do selo continua igual.
- **Movimento.** Com "reduzir movimento" o orbe fica parado (o estado ainda aparece na cor, sem
  clarão). As trocas de estado levam 450 ms e o clarão menos de 1 s, sem bloquear nada.
- **Sem placa de vídeo** (ou com economia de dados), o site usa uma versão em CSS com as cores da
  marca, também parada com "reduzir movimento".

## Auditoria

- axe (jsdom): `ManaOrb` dentro de uma região de status, em `a11y.test.tsx`; aba do Bracket
  Arcana calculando, em `arcana-bracket.test.tsx`; estados do orbe na análise, em
  `deck-roles.test.tsx`.
- E2E: leitura pela câmera e decks (desktop e celular).

## Orbe na marca (cabeçalho)

- Ao lado do logotipo no cabeçalho da área logada (site) e no cabeçalho do painel (app). É
  decorativo: o link continua com o nome do app (logotipo com `title`/rótulo) e a barra do topo
  continua anunciando "Carregando…" no site.
- Acorda só com atividade de mais de 250 ms (ações rápidas e consultas de fundo não o fazem
  piscar). No app, conta os pedidos à API em andamento.
- Abaixo de 360 px de largura some, para o nome do grupo e o sino caberem (reflow em 320 px sem
  rolagem horizontal, conferido).
- axe nas páginas (E2E `a11y.spec.ts`, claro e escuro, desktop e celular) com o cabeçalho novo.
