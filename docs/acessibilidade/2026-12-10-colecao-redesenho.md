# Coleção redesenhada — 10/12/2026

- **Resumo e Procuro / Tenho lado a lado** (≥ 1024px; uma coluna no celular). O resumo continua com um `h2` só para leitores de tela; Procuro / Tenho tem `h2` visível e `h3` para "O grupo procura e você tem".
- **Estado do Procuro / Tenho em texto e ícone** ("Você participa"/"Você não participa"), não só pela cor do interruptor. A confirmação ao ligar/desligar vai numa região `role="status"`.
- **Interruptor do design system** (`Switch`, vale para todo o site): trilho cheio — desligado na cor das bordas fortes (≥ 3:1 contra o cartão), ligado na cor primária — com o botão claro que muda de lado. O estado aparece pela posição e pela cor; o foco visível continua no trilho.
- **Filtros numa janela** (`Modal`, `<dialog>`): botão "Filtros" com `aria-haspopup="dialog"` e, com filtros ativos, um selo com o número (o texto "N filtros ativos" vai em `sr-only`). Na janela, os grupos ficam um embaixo do outro, com `fieldset`/`legend`; o rodapé mostra quantas cartas o filtro deixa e tem "Limpar" e "Ver resultados". Esc fecha e o foco volta para o botão. Fora da janela, "Limpar N filtros" ao lado do total.
- **Adicionar cartas numa janela** quando a coleção já tem cartas (com a coleção vazia, o formulário fica na página, como antes).
- "Ver todas (N)" em "O grupo procura e você tem" com `aria-expanded`.
- Testes do componente atualizados (abrem a janela antes de usar o formulário); E2E da coleção passou.
