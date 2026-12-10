# Retrospectiva de cada pessoa (17.1) — 10/12/2026

- **Página** (`/retrospectiva/pessoa/:id/:ano`): a mesma estrutura das outras retrospectivas (um `h1` "Ana em 2026", seções com `h2`). As cores do ano usam os símbolos de mana com o nome por extenso para o leitor de tela (`ManaText`). O mês a mês tem as barras decorativas e a tabela escondida com `caption` e cabeçalhos.
- **Compartilhar** só aparece para a própria pessoa; a imagem repete o que já está em texto.
- **Painel** (site e app): o cartão da retrospectiva ganhou "O seu ano" ao lado de "Ver a retrospectiva". Corrigido no caminho: o texto do cartão encolhia até virar uma coluna estreita ao lado dos botões no celular. Agora tem uma base de 16rem que ainda pode encolher (conferido a 320 px, sem rolagem lateral, e a 1024 px).
- Axe (WCAG 2.0–2.2 A/AA) na página da pessoa, claro e escuro, no E2E de acessibilidade.
