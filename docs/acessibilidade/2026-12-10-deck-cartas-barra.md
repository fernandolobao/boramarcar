# Cartas do deck: barra e "Adicionar carta" numa janela — 10/12/2026

- Como na Coleção: o título "Cartas" com o botão "Adicionar carta" (`ModalButton`, `aria-haspopup="dialog"`; só para o dono) e, embaixo, uma barra com "Ordenar por" e o modo de ver ("Galeria"/"Lista", `aria-pressed`).
- O formulário de adicionar fica numa `<dialog>` com título; os campos um embaixo do outro (câmera, filtro de identidade, carta, "Onde" e "Cópias" lado a lado, proxy, botão). Esc devolve o foco ao botão. A janela continua aberta depois de adicionar (dá para adicionar várias), com a confirmação na região viva.
- Mesmos nomes da Coleção no site e no app: "Ordenar por" e "Galeria".
- Testes do componente abrem a janela antes de usar o formulário; E2E de decks passou.
