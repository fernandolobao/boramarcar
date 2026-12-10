# App: deck do zero e publicar rascunho (11.1 e 11.2) — 10/12/2026

- **Novo deck** (`apps/mobile/src/app/decks/novo.tsx`): título como cabeçalho, campos com rótulo visível (`TextField`), tipo de jogo em `Choices` (grupo de rádio com nome), "Começar como rascunho" no `Checkbox` do design system (estado `checked` e marca visível além da cor). A explicação do rascunho fica em texto visível, uma vez só (não repetida como dica de acessibilidade). Erros com `accessibilityRole="alert"`.
- **Sugestões de carta** (`card-suggestions.tsx`, agora usadas também no editor): cada sugestão é um botão com nome "Usar sugestão: …", como antes.
- **Publicar** (`publish-deck.tsx`): cartão com cabeçalho e o botão "Publicar deck", que abre as opções logo abaixo (`accessibilityState.expanded`). Quem vê o deck e, por carta, "Usar a da coleção" ou "Adicionar como nova" são grupos de rádio com o nome da carta; a edição da coleção, um `Select`. A confirmação "Deck publicado" é anunciada (`alert`).
- No site essas escolhas ficam numa janela; no app, em linha no próprio cartão (sem modal sobre modal, e o foco não se perde).
- Cores só pelo tema. Sem aparelho nesta sessão: conferido por tipos e lint; entra no ensaio do beta no Expo Go.
