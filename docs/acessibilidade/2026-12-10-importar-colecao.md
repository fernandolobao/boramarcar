# Importar lista para a coleção — 10/12/2026

- Formulário com nome (`aria-label` "Importar lista"), campo de arquivo com `<label>` e dica ligada por `aria-describedby`, e `<textarea>` com `<label>` ("Lista"). O conteúdo do arquivo aparece no campo para conferir antes de importar (nada é enviado ao escolher o arquivo).
- O botão "Importar para a coleção" mostra o orbe no lugar do ícone enquanto importa e no resultado (padrão do projeto: retorno no próprio controle), com o texto "Importando…".
- Resultado numa região `role="status"`: quantas cópias e cartas entraram e, em texto, os nomes não achados. Erros (arquivo grande demais, lista sem cartas) com `FormError`.
- Numa janela (`ModalButton`, `<dialog>` com título; Esc devolve o foco ao botão), aberta por "Importar lista" ao lado de "Adicionar cartas" no resumo da Coleção; com a coleção vazia, o botão fica no cartão de adicionar.
- `CollectionImport` no axe (jsdom).
