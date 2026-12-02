# Destaque do modo mesa no encontro (02/12/2026)

- O destaque é um `<section aria-labelledby>` com um `<h2>` próprio. O título muda com as partidas: "Vai jogar agora?" ou "2 partidas acontecendo".
- **"Retomar" com contexto:** cada partida tem o seu "Retomar". Como podem ser vários, cada um tem `aria-label` com os jogadores ("Retomar a partida de Ana, Bia"). O texto visível está contido no nome (WCAG 2.5.3).
- **Quem não está na partida:** vê a lista sem o botão. Uma frase em texto explica que só quem joga pode retomar; a informação não depende só da falta do botão.
- **Cores e contraste:** o visual e as classes são os do destaque do painel (fundo `arcano`, texto `pergaminho`, `text-ink-200` e `text-gold-300`), já auditados no axe em claro e escuro. Os botões usam `bg-accent`/`text-on-accent`. Quando a pessoa tem uma partida para retomar, o "Começar uma partida" fica em contorno (`ring-white/30`), para não competir com o "Retomar".
- **Teclado:** são links comuns (`<a href>`), com o anel de foco das classes `btn`.
- **Testes:**
  - `e2e/partidas.spec.ts` cobre o destaque (só quem joga retoma; a partida de outros não abre nem pelo endereço);
  - `e2e/a11y.spec.ts` já passa pelo encontro, que agora tem o destaque por causa das partidas semeadas.
