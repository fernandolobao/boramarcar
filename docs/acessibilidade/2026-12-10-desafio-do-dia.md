# Desafio do dia (17.6) — 10/12/2026

- **Página** `/aprender/desafio-do-dia`: um `h1` (o título da pergunta), a mesa com `h2` e uma região por lado (como nos desafios da trilha), as respostas num radiogroup (`Choices`, React Aria: setas, nome e estado anunciados). Depois de responder, as opções ficam desabilitadas (vale a primeira resposta) e o resultado aparece numa região `role="status"`, com o porquê em texto. Certo/errado também em texto e ícone, não só na cor.
- **Ranking do mês**: `<table>` com `th scope="col"`; a própria pessoa marcada em texto ("(você)"). **Histórico**: lista com a data, o título e "acertou"/"errou" em texto.
- **Nomes de carta** da mesa abrem a carta (`CardName`; no app, `CardNameButton`, que agora também vale para as cartas de exemplo das lições e desafios).
- **Painel** e **Aprender**: cartão com `h2`, a sequência em texto ao lado do ícone (decorativo) e o link/botão para a página.
- `DailyQuiz` (antes e depois de responder) no axe (jsdom); a página entrou no E2E de acessibilidade (logado).
