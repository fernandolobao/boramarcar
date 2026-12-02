# Confirmação ao alterar carta da coleção que está em decks

- Componente `ConfirmDialog` (`components/ds/confirm-dialog.tsx`): `<dialog>` modal com `role="alertdialog"`, `aria-labelledby` (título) e `aria-describedby` (a explicação, com os decks e o efeito). O foco começa em "Cancelar" (a opção que não muda nada); Esc desiste.
- Dentro da janela da carta: Esc fecha só a confirmação. O `cancel` repassado pelo React à janela de fora era tratado por ela (fechava as duas); `card-dialog` agora só trata o próprio (`isOwnEvent`), como já fazia com o `close`.
- Quantidade de carta em deck: salva com "Salvar quantidade" (e confirmação), não a cada toque, para não abrir uma confirmação por toque.
- App: `Alert.alert` nativo (acessível), com "Cancelar" (estilo cancel) e "Confirmar"; o botão de remover em deck tem o nome da carta no rótulo acessível.
