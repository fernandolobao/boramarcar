# App: identidade de cor no editor do deck (11.5) — 10/12/2026

- **Selo "Fora da identidade"** nas linhas do deck: ícone de aviso, o texto e as cores em símbolos de mana (a cor não é a única pista). Os símbolos são escondidos do leitor de tela; o nome da linha ganha "fora da identidade do comandante: verde, azul" por extenso.
- **Adicionar carta**: "Só cartas da identidade de …" (`Checkbox`) vem antes do campo de busca, porque muda as sugestões. Uma carta fora da identidade mostra um aviso em região viva (`accessibilityLiveRegion="polite"`) com as cores por extenso. O botão principal passa a "Adicionar mesmo assim", e há "Adicionar ao Talvez" ao lado.
- **Validação**: as cores fora da identidade (um bloco só para o leitor de tela, com as cores por extenso), "Mover para Talvez" (nome com a carta) e "Remover" em dois toques (`ConfirmButton`, com a carta no nome acessível).
- Cores só pelo tema (`danger`, `border`, `surface`). Sem aparelho nesta sessão: conferido por tipos e lint; entra no ensaio do beta no Expo Go.
