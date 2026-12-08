# Proposta: interação do oponente no Bracket Arcana

Status (04/12/2026, decisões do dono): **opção A ligada** em todos os formatos, com a Força recalibrada; **opção B ligada** (mesa média fixa, 25% por turno de cada oponente), com a Proteção e a Resiliência recalibradas. Ver "Bloqueadores na mesa" e "Remoção do motor" em [metodo.md](metodo.md). A opção C segue como proposta.

## O problema

A simulação é uma partida solo (goldfish): ninguém bloqueia, remove ou anula nada. Por isso:

- **Velocidade e Força** medem o melhor caso. Um deck de criaturas sem evasão parece tão rápido quanto um de criaturas voadoras.
- **Proteção e Resiliência** são contagens fixas (quantos protetores, quantas rotas de vitória, quanta recursão). Não medem se o plano sobrevive a uma remoção.
- **Contra-exemplo típico:** um comandante voltron sem proteção e um com cinco protetores têm o mesmo turno de ouro. A diferença só aparece na Proteção, com peso fixo.

## Opções

### A. Bloqueadores na mesa (a mais simples)

A partir do turno 3, cada oponente põe um bloqueador por turno (2/2, até um teto). No combate, cada bloqueador para um atacante sem evasão, o maior primeiro. Voar, atropelar e "não pode ser bloqueada" passam (o modelo já lê evasão).

- **Muda:** Força e Velocidade de decks de combate, ganhando quem tem evasão, atropelar e expansão de campo.
- **Não muda:** combo, dreno e dano direto.
- **Custo:** baixo, em `simulate.ts`, no combate.

### B. Remoção do motor (a que mais importa no bracket)

Depois que o motor fica pronto, a mesa remove a peça mais valiosa com uma chance por turno.

- **Proteção:** um protetor na mão ou em jogo (Heroic Intervention, Lightning Greaves) anula a remoção.
- **Recursão:** a recursão devolve a peça um turno depois. O comandante volta da zona de comando pagando dois a mais.
- **Muda:** a Resiliência e a Proteção passam a vir da simulação ("o plano sobrevive?"), e não só de contagens.
- **Custo:** médio. Exige escolher a chance de remoção (abaixo) e recalibrar os cortes desses dois eixos.

### C. Contramágica (a mais difícil de medir)

Uma chance de a peça-chave ser anulada ao ser conjurada, menor com proteção contra anulação ou com custo zero.

- **Custo:** alto e muito dependente da mesa. Só depois de A e B.

## Recomendação

1. **A primeiro**, num PR só, mantendo os cortes. Mostrar o antes e o depois nos 20 decks de referência e nos 30 mais jogados.
2. **B em seguida.** A simulação passa a rodar as partidas solo **e** as partidas contra a mesa. O turno de ouro mostrado continua o solo, porque é o que o jogador entende, e a Resiliência usa o "contra a mesa".
3. **C** fica na lista de lacunas.

## Decisões que são suas

1. **Contra qual mesa?** Opções:
   - uma **mesa média fixa** para todos, mais simples e comparável;
   - uma mesa por bracket, mais realista e circular, porque o bracket sai da própria nota.

   Recomendo a mesa média.

2. **Chance de remoção por turno, em B.** Proposta: 25% por turno de oponente, aproximando um a dois removedores por oponente nos primeiros oito turnos. Dá para medir depois com as queixas do "Discordo".
3. **Mostrar ao jogador?** Por exemplo, "Seu motor sobrevive a uma remoção em 62% das partidas", na aba, como indicador da Resiliência. Mudaria a interface e a ajuda.
4. **Recalibrar os cortes** de Proteção e Resiliência com os 20 decks de referência. Os pré-construídos e os decks casuais podem cair um ponto.
