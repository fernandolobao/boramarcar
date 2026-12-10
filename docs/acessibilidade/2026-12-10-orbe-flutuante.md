# Orbe flutuante — 10/12/2026

- **Botão de verdade** (`<button type="button">`) com nome acessível ("Abrir o menu"/"Fechar o menu", igual à dica `title`), `aria-expanded` e `aria-controls`. Alvo de 56×56px.
- **Painel**: duas regiões `<nav>` ("Navegação principal", com `aria-current="page"` na seção atual, e "Mais", com os links do rodapé e "Voltar ao topo"). Ao abrir, o foco vai para o primeiro link; **Esc** fecha e devolve o foco ao orbe; clique fora fecha. Links secundários com 32px de altura (≥ 24px, WCAG 2.5.8).
- **Escondido** enquanto o cabeçalho ou o rodapé estão à vista: `inert` e `aria-hidden` (fora da ordem de Tab e dos leitores de tela). Assim nunca fica por cima dos links do rodapé nem do fim da página.
- **Movimento**: entrada e abertura curtas (200 ms / 160 ms) só com `motion-safe`; "Voltar ao topo" rola sem animação com "reduzir movimento" e leva o foco para o conteúdo.
- Fica abaixo das janelas (`z-30`) e some na impressão. A mesa de testes, em tela cheia, não rola: o orbe não aparece.
- E2E novo `e2e/orbe.spec.ts` (aparece ao rolar, foco no primeiro link, Esc devolve o foco, navega, some no fim da página), desktop e celular.
