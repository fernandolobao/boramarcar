# Gravuras arcanas nos estados vazios — 10/12/2026

Os estados vazios (site e app) trocaram a fila dos cinco símbolos de mana por uma gravura de
linha fina do assunto (decks, encontros, ranking, torneios, coleção; o círculo das cinco cores
quando não há assunto), que se desenha ao aparecer.

## Decisões

- **Decorativa.** `aria-hidden` no site; `accessibilityElementsHidden` /
  `importantForAccessibility="no-hide-descendants"` no app. O texto do estado vazio continua sendo
  o conteúdo (e a ação, quando há).
- **Cor.** As linhas usam a cor do texto secundário (`fg-muted`, que já passa 4,5:1); os tons de
  mana e o dourado são só acentos, e nenhum carrega informação.
- **Movimento.** Cada traço se desenha uma vez, em menos de 2 s no total, sem repetir. Com
  "reduzir movimento", a gravura já aparece desenhada.

## Auditoria

- axe: `EmptyState` em `a11y.test.tsx` e as páginas com estado vazio em `a11y.spec.ts` (claro e
  escuro, desktop e celular).
- Testes: geometria das gravuras (tokens) e o componente do site (`sigil.test.tsx`).
