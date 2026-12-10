# Guias para decks pré-montados (17.3) — 10/12/2026

- **Lista** (`/guias`): um `h1`, a seção com `h2` e uma lista de links com o nome do deck (texto do link único por deck), código e data em texto. Sem a lista (MTGJSON fora), o aviso vem como `alert`.
- **Guia** (`/guias/:deck`): um `h1` ("Como melhorar o …"), seções com `h2`. As trocas numa tabela de verdade (`caption` escondida com o nome do deck, `th scope="col"`: Sai, Entra, Função, Preço), com rolagem horizontal só dentro da tabela se faltar espaço (a página não rola de lado). O custo de mana usa os símbolos com nome por extenso; o preço em texto, com a explicação de onde vem.
- Link "Todos os guias" com ícone decorativo e texto; o rodapé ganhou "Guias de decks".
- Conferido em 430 px com dados reais. `/guias` entrou no E2E de acessibilidade (claro e escuro, desktop e celular).
