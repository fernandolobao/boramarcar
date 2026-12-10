# Guias: voltar e rodapé — 10/12/2026

- `/guias` não tinha como voltar nem rodapé. Agora tem, como a Ajuda: "Voltar" (`HistoryBackLink`: volta para a página de onde a pessoa veio no site; aberta direto, vai ao painel ou à página inicial) ao lado do logotipo, e o rodapé com os links e o contato fora do `<main>` (landmark `contentinfo`).
- O guia de cada deck (`/guias/:deck`) mantém "Todos os guias" e ganhou o mesmo rodapé.
- O rodapé das páginas públicas virou um componente (`PublicFooter`), usado pela Ajuda e pelos guias.
- Axe em `/guias` e `/ajuda`, claro e escuro, desktop e celular: sem violações.
