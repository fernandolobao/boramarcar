# Regras da carta no modo mesa (17.10) — 10/12/2026

- Site: item "Regras de uma carta" no menu da mesa (`aria-haspopup="dialog"`) abre uma janela com título; formulário com nome (`aria-label`), campo com rótulo e sugestões (`CardSearch`), botão "Ver as regras". Comandantes da mesa como botões com o nome visível.
- Resultado numa região `role="status"`: título da carta (`h3`), "Como ler" (`h4` e lista ordenada; o tipo de habilidade e os rótulos "Quando/Custo/Efeito" em texto), palavras-chave em `<dl>`, decisões oficiais num `<details>` com `lang="en"` no texto em inglês.
- App: botão com `accessibilityState.expanded` (como o Glossário), resultado em região viva; decisões num botão de abrir/fechar com alvo ≥ 44px.
- `CardRules` no axe (jsdom).
