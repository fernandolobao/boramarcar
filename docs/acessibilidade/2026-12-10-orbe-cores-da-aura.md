# Orbe da marca nas cores da aura — 10/12/2026

- A orbe ao lado do logotipo passa a usar só as cores que a aura mostra na tela e muda de cor junto com ela. Ao trocar de página (ou ao entrar num deck, quando a aura ganha as cores do deck), a cor muda aos poucos (~1,2 s), sem piscar nem saltar.
- Continua decorativa (`aria-hidden` no site; fora da leitura de tela no app) e não comunica nada sozinha: o estado "carregando" continua anunciado pela barra do topo.
- **Reduzir movimento:** a orbe fica parada, como a aura (o relógio comum para); no site, ainda acompanha a rolagem quadro a quadro, igual à aura, sem animação de transição (a cor vai direto para a nova).
- Nenhuma mudança de contraste: a orbe não carrega texto e as outras orbes (esperas) continuam com a paleta inteira.
