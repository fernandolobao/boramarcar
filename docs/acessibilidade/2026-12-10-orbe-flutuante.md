# Orbe flutuante — 10/12/2026

- **Botão de verdade** (`<button type="button">`) com nome acessível ("Abrir o menu"/"Fechar o menu", igual à dica `title`), `aria-expanded` e `aria-controls`. Alvo de 80×80px, sem fundo nem borda: só o orbe, com uma sombra na forma dele para se destacar sobre cartões e imagens (o próprio orbe tem contraste ≥ 3:1 contra o fundo nos dois temas).
- **Painel**: duas regiões `<nav>` ("Navegação principal", com `aria-current="page"` na seção atual, e "Mais", com os links do rodapé e "Voltar ao topo"). Ao abrir, o foco vai para o primeiro link; **Esc** fecha e devolve o foco ao orbe; clique fora fecha. Links secundários com 32px de altura (≥ 24px, WCAG 2.5.8).
- **Escondido** enquanto o cabeçalho está à vista: `inert` e `aria-hidden` (fora da ordem de Tab e dos leitores de tela). No fim da página ele continua; o rodapé ganhou um respiro embaixo (`pb-28`) para nenhum link ficar por trás do orbe (WCAG 2.4.11), conferido no E2E.
- **Movimento**: entrada e abertura curtas (200 ms / 160 ms) só com `motion-safe`; "Voltar ao topo" rola sem animação com "reduzir movimento" e leva o foco para o conteúdo.
- Fica abaixo das janelas (`z-30`) e some na impressão. A mesa de testes, em tela cheia, não rola: o orbe não aparece.
- E2E novo `e2e/orbe.spec.ts` (aparece ao rolar, foco no primeiro link, Esc devolve o foco, navega, no fim da página continua sem cobrir nenhum link do rodapé), desktop e celular.
