# Melhore com o que você já tem (17.2) — 10/12/2026

- **Seção** no topo da aba "Funções" (só o dono): `h2` "Melhore com o que você já tem", a explicação em texto e o botão "Procurar na minha coleção". O resultado entra numa região viva (`aria-live="polite"`); enquanto procura, o orbe com o texto "Procurando na sua coleção…".
- **Cada função** tem um `h3` com o número por extenso ("Remoção: 4 de 8"). As cartas trazem o nome, o custo (símbolos com nome por extenso), as cópias livres em texto e o botão "Adicionar ao deck", com o nome da carta no nome acessível (há um por carta). Depois de adicionar, o botão vira "No deck" com ícone e texto, e a confirmação é anunciada (`role="status"`).
- **Mais baratas para comprar**: botão com `aria-expanded` e `aria-controls`; a lista mostra o nome e o preço em texto (reais pela PTAX, ou dólar sem a cotação), com a explicação de onde vem o preço.
- Ícone novo no mapa: `price` (Coins), decorativo, sempre com texto ao lado.
- Componente no teste de acessibilidade (axe em jsdom); o fluxo no E2E de decks.
