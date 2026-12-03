# 03/12/2026 — Bracket Arcana: "Discorda de alguma nota?"

Formulário no fim da aba Bracket Arcana para dizer que uma nota deveria ser mais alta ou mais baixa.

## O que foi auditado

- **Abrir e fechar:** um `<button>` com `aria-expanded` e `aria-controls` apontando para o formulário; o mesmo ícone de feedback do resto do site (`Icon name="feedback"`, decorativo) com texto visível.
- **Campos:**
  - eixo num `<select class="select">` com `<label>`; cada opção diz a nota atual ("Força (5 de 10)");
  - sentido em dois botões de opção dentro de `<fieldset>`/`<legend>` ("Ela deveria ser"), com rótulo clicável e alvo ≥ 24 px (`min-h-6`);
  - comentário opcional num `<textarea>` com `<label>` e dica ligada por `aria-describedby`; `maxLength` de 1000 (o servidor confere também).
- **Retorno:** a confirmação aparece num `role="status"` sempre presente (vazio até enviar), então é anunciada; erros pelo `FormError` (`role="alert"`). O botão "Enviar" fica desabilitado enquanto envia.
- **Estrutura:** a seção tem um `<h3>` (`section-title`), no mesmo nível de "Motor do deck" e "Como chegamos aqui".
- **Cores e contraste:** só classes por função (`muted`, `border-line`, `btn-*`, `input`, `select`).

## Testes

- `arcana-bracket.test.tsx`: axe (WCAG 2.0–2.2 A/AA e boas práticas) com o formulário aberto, sem violações; teclado e nomes acessíveis pelos papéis (`combobox`, `radio`, `textbox`, `button`).
- E2E de decks (aba Bracket Arcana) e `a11y.spec.ts` (claro/escuro, desktop/celular).
