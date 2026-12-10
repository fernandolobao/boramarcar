# Procuro / Tenho pelos decks (17.5) — 10/12/2026

O que a pessoa procura passou a vir dos decks; a lista manual (campo, "Procurar" e "Tirar") saiu.

- **"O que falta neste deck"** (página do deck, só o dono) e **"O que falta nos seus decks"** (fim da lista de Decks): seção com `h2`/cabeçalho e explicação em texto. Cada nome de carta abre a carta (site: `CardName`; app: `CardNameButton`). Quantas faltam e quem tem estão em texto, não só em cor. No resumo, os decks onde falta são links (`<a>` no site; `accessibilityRole="link"` no app, com `hitSlop` para o alvo de toque).
- **Coleção**: a seção "Procuro / Tenho" ficou com o interruptor de participar (`Switch` com dica associada), um link para os decks e "O grupo procura e você tem". Confirmações em `role="status"` / região viva.
- `MissingCards` entrou no axe (jsdom); as páginas de deck, Decks e Coleção já estão no E2E de acessibilidade.
