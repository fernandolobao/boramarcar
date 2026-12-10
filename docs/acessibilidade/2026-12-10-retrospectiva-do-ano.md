# Retrospectiva do ano (17.1) — 10/12/2026

- **Página** (`/retrospectiva/:grupo/AAAA`): a mesma estrutura da do mês (um `h1`, seções com `h2`). O "mês a mês" tem barras decorativas (`aria-hidden`) e uma tabela escondida para leitores de tela, com `caption`, `th scope="col"` e o mês por extenso em `th scope="row"`, como a atividade do painel. "O ano ainda não acabou" vem em texto logo abaixo do resumo.
- **Imagem para compartilhar**: link "Baixar a imagem para compartilhar" (`download`), com o ícone decorativo e uma dica em texto. A imagem repete o que já está na página em texto, então quem não vê não perde nada.
- **Painel** (site e app): cartão com título (`h2`/cabeçalho), o texto e o botão "Ver a retrospectiva" (o título já diz qual). No grupo, o botão "Retrospectiva de 2026" ao lado do mês.
- Axe (WCAG 2.0–2.2 A/AA) na página do ano no E2E de acessibilidade, claro e escuro.
