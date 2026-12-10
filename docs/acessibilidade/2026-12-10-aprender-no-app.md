# "Pronto para a primeira mesa" e "Nunca jogou Magic?" no app (12.5) — 10/12/2026

- **Selo no grupo** (`apps/mobile/src/app/grupo.tsx`): o texto "Pronto para a primeira mesa" aparece por extenso (a cor não é a pista); o ícone de lições é decorativo (`Icon` já sai escondido do leitor de tela). Como a linha do membro é um único link com `accessibilityLabel` (nome, papel), o selo entra no fim do mesmo rótulo, para o VoiceOver/TalkBack ler tudo de uma vez.
- **Convite** (`apps/mobile/src/app/convite/[codigo].tsx`): cartão novo com título marcado como cabeçalho (`accessibilityRole="header"`), o texto e um botão secundário "Aprender a jogar" (o mesmo `Button` do app, com alvo de 44 pt). Vem depois do cartão de entrar no grupo, então a ação principal continua sendo a primeira.
- Cores só pelo tema (`colors.border`, `colors.surface`, `colors.text`), nos temas claro e escuro.
- Sem aparelho nesta sessão: conferido por tipos e lint; entra no ensaio do beta no Expo Go.
