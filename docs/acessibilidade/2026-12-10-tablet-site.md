# Site no tablet (item 15.2 do roadmap) — 10/12/2026

## Levantamento

28 telas (painel, disponibilidade, encontros, grupo, ranking, decks e deck, editor, mão inicial, coleção, torneios, lojas, perfil, jogador, notificações, configurações, aprender, glossário, ajuda e a página inicial) com o grupo fictício do showcase, em **768×1024**, **1024×768** e **820×1180**, com toque.

- Nenhuma tela com rolagem horizontal (`scrollWidth` igual à largura da janela).
- O conteúdo usa a largura toda até ~1000 px e as grades (cartas, coleção, conquistas, mesas do torneio) ganham colunas com a largura; os diálogos são proporcionais (`min(94vw, …)`). Por isso **não foi criada uma faixa de tablet nova nos tokens**: as faixas `sm`/`md`/`lg` já cobrem o tablet.

## Problema encontrado e corrigido

- **"Horários em que a mesa fecha"** (painel e Disponibilidade): a linha usava `flex-wrap`, então no tablet o botão "Marcar encontro" ficava ao lado em umas linhas e embaixo em outras, conforme o tamanho do texto (lista com botões desalinhados, difícil de percorrer com o olho). Agora, a partir de 640 px, o texto ocupa o espaço que sobra e o botão fica sempre à direita; no celular, sempre embaixo. A ordem de leitura e de foco não mudou (texto, depois o botão).

## Testes

- `e2e/a11y.spec.ts`: 12 telas no tablet (768×1024, com toque), claro e escuro, com axe (WCAG 2.0–2.2 A/AA) e uma checagem de rolagem horizontal. Só no projeto de computador (o `mobile` já cobre o celular).
