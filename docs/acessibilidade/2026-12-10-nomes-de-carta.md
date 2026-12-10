# Nomes de carta abrem a carta — 10/12/2026

Regra do projeto: todo nome de carta abre a janela da carta. As telas novas da Fase 17 tinham nomes em texto puro; corrigido:

- **Site** (`CardName`, botão com o nome visível): tabela de trocas e comandante dos guias, "Melhore com o que você já tem" (coleção e mais baratas), alternativas por função, comandante das retrospectivas (mês, ano e de cada pessoa).
- **Páginas públicas** (guias e retrospectivas): a página entrega os dados das cartas citadas (`DeckPrintsProvider`; nos guias, guardados junto com o guia; nas retrospectivas, do cache de cartas), então a janela abre sem login. Sem login, o texto da carta fica em inglês (a tradução para o português pede login).
- **App** (`CardNameButton`, novo): botão com o nome visível e a dica "Ver …", que busca a carta e abre o visualizador em tela cheia; nas sugestões de "Melhore com o que você já tem", nas mais baratas e nas alternativas por função. As linhas que eram um bloco só para o leitor de tela (`accessible`) deixaram de ser, para o botão ficar alcançável.
- Conferido no navegador, sem login: o nome na tabela do guia abre a janela com a imagem, o texto, a edição e o preço.
