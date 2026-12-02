# Aba "Bracket Arcana" na análise do deck (02/12/2026)

- **Notas em texto:** as seis notas ficam numa `dl` (nome do eixo e "N / 10").
- **Hexágono decorativo:** o radar é `aria-hidden`, porque os mesmos dados estão em texto.
  - **Contorno:** 2 px na cor primária, com preenchimento em 20%. A grade usa `stroke-line`, os rótulos `fill-fg` e todas as cores vêm dos tokens, então valem nos temas claro e escuro.
  - **Rótulos:** cada vértice tem o nome e a nota, direto no gráfico, e o `viewBox` tem margem para eles não serem cortados em 320 px.
  - **Pontos:** 8 px de diâmetro, com anel da cor da superfície.
- **"Como chegamos aqui":** usa `details`/`summary` nativos, um por eixo, com o foco visível do projeto.
  - Cada indicador mostra o valor em texto (turno, %, contagem) e as cartas que contaram, como links do `CardNames`.
- **Motor do deck:** tem um `h3` próprio.
  - O "Ajustar motor" abre um formulário com `fieldset`/`legend` ("Peças do motor"), filtro com `label` e checkboxes nativas com rótulo clicável.
  - A contagem de escolhidas fica num `role="status"`.
  - "Voltar ao automático" só aparece quando há motor escolhido.
- **Carregando e erro:** o carregamento é texto em `muted`. O erro usa `role="alert"` com "Tentar de novo".
- **Testes:**
  - `arcana-bracket.test.tsx` passa o axe (jsdom) com todos os `details` e o editor do motor abertos;
  - `e2e/decks.spec.ts` passa o axe do Playwright no painel da aba, no tema claro.
