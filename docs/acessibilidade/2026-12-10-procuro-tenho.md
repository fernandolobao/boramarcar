# Procuro / Tenho (17.5) — 10/12/2026

- **Seção na Coleção** (site e app): título (`h2`/cabeçalho), explicação em texto, o interruptor "Mostrar ao grupo…" (`Switch` do design system, com a dica ligada por `aria-describedby`/`accessibilityHint`), o campo da carta com sugestões e o botão "Procurar". Confirmações em `role="status"` / região viva; erros como alerta.
- **Listas**: "O que você procura" e "O grupo procura e você tem" com subtítulos (`h3`). Cada nome de carta abre a carta (site: `CardName`; app: `CardNameButton`). Quem tem e quantas livres em texto. "Tirar" leva o nome da carta no nome acessível (há um por linha); tirar uma carta da lista não é destrutivo (dá para procurar de novo), então é um clique só.
- Componente no axe (jsdom); a página da Coleção já está no E2E de acessibilidade.
