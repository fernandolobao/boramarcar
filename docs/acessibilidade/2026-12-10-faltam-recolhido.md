# O que falta nos decks, recolhido — 10/12/2026

- Resumo em texto no topo ("Faltam N cartas; M delas alguém do grupo tem livre"), à vista só as cartas que alguém tem (com quem tem).
- As outras ficam num `<details>`/`<summary>` (site) ou num botão com `accessibilityState.expanded` (app), fechado por padrão, numa lista compacta: cada nome continua abrindo a carta; quantidade e decks em texto. Sem repetir "ninguém tem" em cada linha.
- O `summary` tem nome em texto ("As outras 44 (ninguém do grupo tem)" / "Ver as 44 cartas"); alvo ≥ 44px no app.
- E2E de decks atualizados (abrem a lista antes de procurar a carta); axe passou.
