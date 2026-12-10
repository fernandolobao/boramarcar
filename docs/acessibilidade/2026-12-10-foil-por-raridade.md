# Foil por raridade — 10/12/2026

Aro iridescente nos selos de conquista (perfil e janela de conquistas novas) conforme a raridade
(comum sem foil, incomum prata, rara dourado, mítica laranja e vermelho com brilho) e no
comandante do deck (dourado), no site e no app.

## Decisões

- **Decorativo.** O aro é um pseudo-elemento (site) ou um canvas escondido do leitor de tela
  (app). Nada no aro carrega informação que não esteja em texto: o nome e a descrição da
  conquista continuam iguais. A raridade é um enfeite (não muda o que a conquista é), então não
  ganhou texto próprio.
- **Contraste.** O aro fica fora do selo (não muda o ícone sobre o fundo do selo, que continua
  com o mesmo contraste); a mítica brilha por fora com uma sombra, sem cobrir o rosto da peça.
- **Movimento.** O brilho gira devagar (uma volta em 7 s) ou segue a luz das cartas holográficas
  (mouse/inclinação). Com "reduzir movimento", fica parado, no site e no app.
- **Pódio.** O 1º lugar já tem um degradê metálico com reflexo próprio; um aro por cima
  duplicaria o efeito, então ficou como está.

## Auditoria

- axe (jsdom e E2E `a11y.spec.ts`): perfil e páginas de deck, claro e escuro, desktop e celular.
- Testes: raridade de toda conquista (core), cores do foil (tokens), `foilProps` (site).
