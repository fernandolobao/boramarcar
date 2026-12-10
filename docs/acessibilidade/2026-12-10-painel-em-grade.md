# Painel em grade — 10/12/2026

- Em telas largas (≥ 1024px), as seções do Painel ficam em linhas de duas: Pódio (mais largo) ao lado do Desafio do dia, e o resto em pares (Rivalidades, Com quem jogar, Atividade, Horários, Comandantes, Próximos encontros). No celular e no tablet em pé, uma coluna, como antes.
- **Ordem do DOM = ordem visual** (esquerda → direita, de cima para baixo): leitor de tela e Tab seguem a mesma ordem que se vê. Os títulos (`h2`) e as regiões não mudaram.
- A pilha de cartas continua: cada linha é uma carta da pilha. O foco de teclado coberto por outra linha continua rolando a página para aparecer (WCAG 2.4.11).
- Sem rolagem horizontal em 320px (a grade só vale a partir de 1024px). E2E de acessibilidade (axe, claro e escuro, desktop e celular) passou.
