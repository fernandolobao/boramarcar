# Bracket Arcana: como avaliar cartas e decks

O que aprendemos ajustando o Bracket Arcana com decks reais (dez/2026). Vale para quem for mexer nos classificadores (`packages/core/src/arcana/features.ts`), na simulação (`simulate.ts`) ou nas notas (`score.ts`). O desenho está em `docs/superpowers/specs/2026-12-03-bracket-arcana-design.md`.

## Antes de mexer em pesos

1. **Confira os dados antes do modelo.** O deck "Full Belly Hobbitsses" tinha Força 1 e Resiliência 1 por um motivo simples: as criaturas estavam sem poder no cache (carta salva antes do Bracket Arcana). Nenhum peso conserta dado faltando. A aba agora completa as cartas antigas antes de calcular (`ensureCardDetails`).
   - **Sintoma típico de dado faltando:** uma nota "impossível", ou seja, 1 num eixo em que o deck claramente faz algo.
2. **Reproduza com uma lista pública parecida, não com suposição.** Para cada queixa de um deck, ache a lista pública mais vista com o mesmo comandante (as APIs de listas públicas e o MTGJSON, para os pré-construídos) e rode as notas antes e depois da mudança.
   - **Não guarde no repositório a lista de um usuário:** use uma pública equivalente.
3. **Rode o levantamento das lendárias:** `pnpm --filter @boramarcar/core arcana:survey`. Ele mostra, por mecânica, quantos comandantes a usam, quantos são populares e em quantos o modelo não vê nada.
   - **O próximo sinal a modelar** é o que tem muitos populares **e** muitos "em branco".
   - **O levantamento lê só o texto:** sem as tags do Tagger, o "em branco" exagera. Use-o para comparar mecânicas entre si, não como número absoluto.

## Classificadores (o que cada carta faz)

- **Tags do Tagger primeiro, texto depois.** O texto completa o que não tem tag e corrige tags que enganam:
  - a ave do Swan Song é do oponente;
  - quem ganha vida com Espadas é o oponente.
- **Tire o texto de lembrete (entre parênteses) antes de casar padrões.** Ele engana:
  - o "segundo dividido" parece trava;
  - o Tesouro parece fonte de mana `{T}`.
- **Condição × efeito:** "sempre que você **ganhar** vida" é condição (quem paga), e "…, **você ganha** 1 de vida" é efeito (quem gera). Separe pela vírgula. O mesmo vale para "sempre que uma criatura morrer" × "sacrifique".
- **Recorrente × uma vez:** um gatilho ("sempre que", "no início de") ou uma habilidade de virar (`{T}:`) se repete todo turno. "Ao entrar" ou ao conjurar acontece uma vez. A diferença muda tudo na simulação.
- **Face da frente:** "Instantânea // Terreno" é mágica. Terrenos que respondem (Otawara, Boseiju) contam como interação.
- **Buscar terreno não é tutor:** fetchland diz "Forest or Island card", não "basic land".
- **Teste cada sinal novo em cartas reais** das fixtures (`__fixtures__/cards.json`) e procure também **falsos positivos**: revise a saída em todas as cartas, não só nas do teste.

## Simulação (partidas solo)

- **Ela só vê o que é modelado.** Se uma mecânica decide como o deck vence, ela precisa estar na simulação, senão o turno de ouro fica alto demais. Já modelado:
  - marcadores +1/+1 que crescem e os que aumentam marcadores;
  - fichas;
  - dreno por ganho de vida;
  - o Anel;
  - veneno, dano de comandante e combo decisivo;
  - ramp e busca de terreno.
- **Ainda não modelado:**
  - mana grátis e rituais;
  - habilidades de mana de comandantes (Kinnan, Urza);
  - aristocratas (sacrifício com dreno por morte);
  - motores de compra por gatilho;
  - dano a cada mágica;
  - "landfall" que causa dano.

  Por isso, turbo sem terrenos e mana de artefatos parecem mais lentos do que são.

- **Aproximações simples e honestas:** cada fonte recorrente vale um evento por turno, com teto de criaturas e sem oponentes. Documente a aproximação no código.

## Motor e notas

- **Combo só vira o motor em deck de combo:** um combo decisivo de 2 cartas, ou 4 ou mais tutores. Um combo de 3 cartas que "aparece" num deck de criaturas é rota extra, não o plano.
- **"Infinito" no Spellbook** (mana, storm, compra) é como os combos de cEDH aparecem. Conta como decisivo, mas não vira o motor sozinho.
- **Quando o motor é o comandante**, "quando o motor fica pronto" é só "quando o comandante entra". Pese pouco os indicadores que dependem disso (turno do motor, motor até o turno 6).
- **Mana conta, pesada pelo custo:** custo 0–1 vale mais que 2, e 2 vale mais que 3. Na mão inicial, ramp barato conta como fonte de mana; o cEDH troca terreno por mana rápida.

## Calibração

- **Fixtures:** as listas públicas ficam em `__fixtures__/reference-decks.json` e `reference-cards.json`, baixadas uma vez e compactadas. O teste `calibration.test.ts` falha se um ajuste tirar os decks das faixas.
- **Faixas pelo grupo, não por deck:** mediana do cEDH, média do pré-construído e a ordem cEDH > casual ≥ pré-construído. Os limites conhecidos do modelo ficam escritos no teste.
- **Cada correção pedida por um usuário vira um caso no teste**, com a data e o porquê. Exemplos já no teste: o Turtle Power alterado ("cowabunga") e Frodo + Sam.
- **Depois de mudar uma escala** (um indicador novo, um peso), reveja os cortes (`ARCANA_CUTS`) olhando a nota contínua de todos os decks, não só a do deck da queixa.
