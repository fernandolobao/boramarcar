# Aviso de desvincular deck importado (03/12/2026)

- **Site:** a confirmação usa o `ConfirmDialog` do projeto (#344), um `alertdialog` com título e descrição ligados, o foco inicial em "Cancelar" e Esc para desistir. Funciona dentro de outra janela (ex.: a de trocar edição).
- **Texto:** o título diz a origem ("Desvincular do Moxfield?"). O texto explica o efeito (o deck deixa de sincronizar) e o caminho para atualizar depois ("Colar lista atualizada").
- **Uma vez só:** a pergunta aparece uma vez por visita à página. Depois de confirmar, as mudanças seguintes não perguntam de novo, e o servidor já tirou o vínculo.
- **App:** usa um `Alert` nativo ao entrar no modo de edição ou ao colar uma lista, com "Cancelar" como opção de cancelar.
- **Testes:** `deck-source-link.test.tsx` passa o axe com a janela aberta e testa confirmar, cancelar e a pergunta única.
