# Orbe de mana (indicador de espera) — 10/12/2026

O orbe de mana substitui o spinner do app (`Loading`), aparece no `ErrorState` do app e, no site,
no cálculo do Bracket Arcana (no lugar do hexágono) e no selo de etapa do leitor de cartas.

## Decisões

- **Decorativo.** O orbe é `aria-hidden` no site e `accessibilityElementsHidden` /
  `importantForAccessibility="no-hide-descendants"` no app. Quem diz o estado é o texto ao lado
  (região `role="status"` no site) ou o rótulo da tela de carregamento ("Carregando…") no app.
- **Cor não é a única pista.** Erro em brasa, "pronto" com clarão: o texto ao lado sempre diz a
  mesma coisa ("Não reconheci a carta…", "Achei: …"). No leitor, o ícone de etapa virou o orbe, e
  o texto do selo continua igual.
- **Movimento.** Com "reduzir movimento" o orbe fica parado (o estado ainda aparece na cor, sem
  clarão). As trocas de estado levam 450 ms e o clarão menos de 1 s, sem bloquear nada.
- **Sem placa de vídeo** (ou com economia de dados), o site usa uma versão em CSS com as cores da
  marca, também parada com "reduzir movimento".

## Auditoria

- axe (jsdom): `ManaOrb` dentro de uma região de status, em `a11y.test.tsx`; aba do Bracket
  Arcana calculando, em `arcana-bracket.test.tsx`.
- E2E: leitura pela câmera e decks (desktop e celular).
