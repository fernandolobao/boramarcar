# Histórico do deck

- Aba "Histórico" nas abas da análise (só para o dono), carregada ao abrir; "Carregando…" em texto e erro em `role="alert"` com "Tentar de novo".
- Cada versão é um item de lista com título (`h3`: tipo da versão), data em `<time>`, números numa `<dl>` (termo e valor) com a diferença em texto ("28 (−11)"), não só por cor.
- Curva em miniatura decorativa (`aria-hidden`); a curva vai por extenso em `sr-only` ("Curva de mana: 0: 0, 1: 8…").
- Mudanças em lista; acima de 8, o resto em `<details>` ("Ver mais N mudanças").
- "Voltar para esta versão": nome com a data (WCAG 2.5.3 contém o texto visível), confirmação em dois cliques (padrão do projeto, sem `window.confirm`); o resultado sai em `role="status"`.
