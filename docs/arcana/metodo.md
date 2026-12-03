# Bracket Arcana: como avaliar cartas e decks

O que aprendemos ajustando o Bracket Arcana com decks reais (dez/2026). Vale para quem for mexer nos classificadores (`packages/core/src/arcana/features.ts`), na simulação (`simulate.ts`) ou nas notas (`score.ts`). O desenho está em `docs/superpowers/specs/2026-12-03-bracket-arcana-design.md`.

## Antes de mexer em pesos

1. **Confira os dados antes do modelo.** O deck "Full Belly Hobbitsses" tinha Força 1 e Resiliência 1 por um motivo simples: as criaturas estavam sem poder no cache (carta salva antes do Bracket Arcana). Nenhum peso conserta dado faltando. A aba agora completa as cartas antigas antes de calcular (`ensureCardDetails`).
   - **Sintoma típico de dado faltando:** uma nota "impossível", ou seja, 1 num eixo em que o deck claramente faz algo.
2. **Reproduza com uma lista pública parecida, não com suposição.** Para cada queixa de um deck, ache a lista pública mais vista com o mesmo comandante (as APIs de listas públicas e o MTGJSON, para os pré-construídos) e rode as notas antes e depois da mudança.
   - **Não guarde no repositório a lista de um usuário:** use uma pública equivalente.
3. **Rode o levantamento das lendárias:** `pnpm --filter @boramarcar/core arcana:survey`. Ele mostra, por mecânica, quantos comandantes a usam, quantos são populares e em quantos o modelo não vê nada.
   - **O próximo sinal a modelar** é o que tem muitos populares **e** muitos "em branco".
   - **Mecânicas de coleção:** `arcana:survey -- --palavras` cruza as palavras-chave do Scryfall com as lendárias em branco. Cada coleção traz uma (amass, connive, discover, firebending…); encaixe-a num efeito que já existe (compra, fichas, bônus ao atacar) antes de criar um sinal.
   - **Além das lendárias:** `arcana:survey -- --consulta "t:planeswalker"` (ou `"t:enchantment -t:creature"`, `"t:artifact -t:creature -t:land"`, `"(t:instant or t:sorcery)"`) levanta as cartas mais jogadas de outro tipo; `--branco "*"` lista todas as em branco. As cartas de um deck são, na maioria, não lendárias: o modelo precisa lê-las também.
   - **Para achar o padrão que falta**, liste os textos das lendárias em branco de uma mecânica: `pnpm --filter @boramarcar/core arcana:survey -- --branco "gatilho de ataque"`. Modele o que se repete em várias cartas; efeito de uma carta só fica de fora.
   - **O levantamento lê só o texto:** sem as tags do Tagger, o "em branco" exagera. Use-o para comparar mecânicas entre si, não como número absoluto.

4. **Rode as notas nos decks mais jogados:** `pnpm --filter @boramarcar/core arcana:top` baixa o deck médio dos 30 comandantes mais jogados do ano (EDHREC) e imprime as seis notas, o motor e os temas de cada um. São decks reais de bracket ~3: se a maioria cai em 8–9 num eixo, a escala desse eixo está frouxa; se o motor não bate com os temas, a escolha do motor errou.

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
- **Cartas de duas faces:** o texto vem com as duas faces juntas. Uma mágica com terreno atrás tem "{T}: Add" da face de terreno; isso não é ramp (é a jogada de terreno). Olhe a linha de tipo (`… // Land`) antes de contar mana.
- **Meça antes e depois:** `arcana:concordancia` mostra precisão e cobertura de cada sinal contra o Tagger, nas cartas mais jogadas primeiro. Separe o que é erro do que é escolha do modelo (busca de terreno é ramp, contramágica protege o motor) e ajuste a definição da medição, não o classificador, quando for escolha.
- **Teste cada sinal novo em cartas reais** das fixtures (`__fixtures__/cards.json`) e procure também **falsos positivos**: revise a saída em todas as cartas, não só nas do teste.

## Fichas: classifique pelo efeito, não pelo nome

Há dezenas de tipos de ficha (o Scryfall lista 52 que não são criatura). Para o Bracket Arcana, o que importa é **o que cada uma faz no jogo**. Agrupe pelo efeito (`ArtifactTokenKind` em `features.ts`):

| Efeito                     | Fichas                                                          | Na simulação                                  |
| -------------------------- | --------------------------------------------------------------- | --------------------------------------------- |
| `mana`: mana de uma vez    | Tesouro, Ouro, Eldrazi Spawn/Scion                              | Mana no turno; se a fonte repete, todo turno  |
| `source`: fonte permanente | Planeta e outros terrenos-ficha, Powerstone, mana rock em ficha | Um terreno a mais, a partir do turno seguinte |
| `land`: busca terreno      | Lander                                                          | Um terreno a mais, no turno seguinte          |
| `food`: ganha 3 de vida    | Comida                                                          | Evento de ganho de vida (alimenta o dreno)    |
| `grow`: um +1/+1           | Mutagen, papéis (Roles), Map                                    | Marcador na maior criatura                    |
| `draw`: compra ou filtra   | Pista e investigar, Sangue, Junk, Shard                         | Compra (Consistência)                         |
| `incubator`                | Incubator e incubate N                                          | Criatura N/N no turno seguinte                |

Junto com as fichas:

- **Multiplicadores:** "o dobro" (Doubling Season, Parallel Lives) dobra tudo. "Mais uma ficha de tal tipo" (Peregrin, Donatello) soma uma a cada criação.
- **Cópias:** Helm of the Host e Kiki-Jiki copiam a maior criatura, com ímpeto.
- **Gatilhos de criatura entrando:** cada criatura, ficha ou cópia que entra dispara dano, marcadores ou vida. Por isso fichas e cópias valem mais com eles.
- **Um tipo novo de ficha** (cada coleção traz um): leia a definição no texto de lembrete da carta e encaixe num grupo. Só crie um grupo se o efeito for novo.
- **"Comida ou Tesouro":** escolha, então conta uma ficha, a de maior valor para o plano.
- **Gatilho na frase anterior** ("Whenever…. If…, you create"): também repete.

## Outras mecânicas já modeladas

| Mecânica                                    | Exemplos                                                                                                                    | Sinal (`features.ts`)                 | Na nota                                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------- |
| Dano a cada ataque                          | Sanctum Seeker, Hellrider (por atacante), Arabella                                                                          | `attackDrain`                         | Força: perda de vida a cada ataque                                                        |
| Aristocratas                                | Blood Artist, Zulaport, com uma saída de sacrifício                                                                         | `deathDrain`                          | As fichas do turno são sacrificadas e cada morte drena                                    |
| Dano por mágica                             | Guttersnipe                                                                                                                 | `spellDrain`                          | Com ele em jogo, o deck conjura instantâneas e feitiços                                   |
| Lordes e anthems com o tamanho              | "Other Elf creatures you control get +1/+1", Goblin King, Elesh Norn                                                        | `anthemSize`                          | +N em cada criatura                                                                       |
| Mana que cresce                             | Gaea's Cradle, Elvish Archdruid; Cabal Coffers                                                                              | `dynamicMana`                         | Mana por criatura ou por terreno                                                          |
| Terreno que vira criatura                   | Mutavault, Lair of the Hydra                                                                                                | `manland`                             | Ataca a partir do turno 4                                                                 |
| Correção de cor                             | Duals, Command Tower, fetchlands, Urborg/Yavimaya                                                                           | `fixer`                               | Consistência (só em decks de 2+ cores)                                                    |
| Cemitério                                   | Flashback, escape, unearth…; Muldrotha                                                                                      | `recursion`, `selfMill`               | Resiliência                                                                               |
| Compra por ataque ou dano a jogador         | Toski, Bident of Thassa                                                                                                     | `draw`                                | Consistência                                                                              |
| Cartas preparadas (criatura // feitiço)     | Emeritus of Woe // Demonic Tutor                                                                                            | As duas faces vêm juntas no texto     | O feitiço conta (tutor, ramp, recursão)                                                   |
| Sacrifício como custo                       | Culling the Weak (ritual), Diabolic Intent (tutor), Crop Rotation                                                           | `sacCost`, `ritualMana`               | Sem o que sacrificar, a mágica não sai; o ritual dá mana                                  |
| Sacrifício como valor                       | Altares (Ashnod's, Phyrexian, Phyrexian Tower); Ayara (compra); Tymaret, Bosh (dano); Bontu (dreno)                         | `sacValue`, `sacOutlet`               | As fichas do turno viram mana (segunda fase principal), compra ou dano                    |
| Voltron                                     | "Equipped/enchanted creature gets +N/+M"                                                                                    | `attachBonus`                         | O bônus se soma no comandante (dano de comandante), ou na maior criatura                  |
| Landfall                                    | Koth (dano), Bristly Bill (+1/+1), Aesi (compra), Dal R'El (mana)                                                           | `landfall`                            | A cada terreno que entra (jogada, busca, terreno-ficha)                                   |
| Terrenos a mais                             | Azusa (2), Aesi (1)                                                                                                         | `extraLands`                          | Mais de um terreno por turno                                                              |
| Motor de mágica                             | Balmor (+1/+0 no time), Aziza (cópia)                                                                                       | `spellPump`, `spellCopy`              | +N no time a cada mágica; cópias contam em dobro                                          |
| Bônus por mágica na própria criatura        | Prowess, Veyran, Shantotto ("+X/+0" ≈ 2)                                                                                    | `spellPumpSelf`                       | +N na criatura a cada mágica do turno                                                     |
| Bônus ao atacar                             | Ruby ("whenever ~ attacks, ~ gets +2/+2")                                                                                   | `attackPump`                          | +N quando ataca                                                                           |
| Golpe duplo para equipada/encantada         | Halvar, Reyav                                                                                                               | `equippedDoubleStrike`                | A criatura que carrega os equipamentos bate duas vezes                                    |
| Compra ao conjurar um tipo de mágica        | Sram (Aura, Equipamento, Veículo)                                                                                           | `draw`                                | Consistência                                                                              |
| Volta quando morre                          | Athreos, Yedora, Meren                                                                                                      | `recursion`                           | Resiliência                                                                               |
| Amass                                       | Saruman, Gothmog                                                                                                            | `tokens`                              | Um Exército N/N (cresce a cada gatilho; aproximado como uma ficha por vez)                |
| Compra por mecânica de coleção              | Connive, explore, discover, cascade, seek; "{T}: compre" (Loran); constellation                                             | `draw`                                | Consistência                                                                              |
| Mana pelo maior poder; Kinnan               | Selvala, Marwyn; Kinnan                                                                                                     | `dynamicMana: 'power'`, `manaBoost`   | Mana igual ao maior poder; +1 por permanente (não terreno) virado para mana               |
| Dobra o poder a cada combate                | Xenagos                                                                                                                     | `combatDouble`                        | A maior criatura bate em dobro                                                            |
| Dreno pela carta revelada                   | Yuriko                                                                                                                      | `revealDrain`                         | A cada ninja (ou comandante) que causa dano, cada oponente perde o custo da carta do topo |
| Bônus de equipamento por quantidade         | Blackblade (por terreno ≈ 5), Conqueror's Flail (por cor ≈ 3), Wrecking Ball Arm (base 7/7 ≈ +4), Genji Glove (golpe duplo) | `attachBonus`, `equippedDoubleStrike` | No comandante que carrega                                                                 |
| Virar os bloqueadores                       | Sleep, Donatello ("tap all/up to N target creatures"), "não podem bloquear"                                                 | `tapsBlockers`                        | Alcance evasivo na Força (sem bloqueadores na partida solo, o efeito é abrir o ataque)    |
| Atordoar por muito tempo                    | T'Pol (2+ atordoamento), Spider-Woman ("não desvira enquanto…")                                                             | `answers: creature`                   | Interação; virar por um turno não conta                                                   |
| Desvirar terrenos ou permanentes            | Patron of the Orochi, Ioreth, Seedborn Muse                                                                                 | `ramp`                                | Mana a mais                                                                               |
| Tomar o controle para atacar                | Edea                                                                                                                        | `stealAttacker`                       | Um atacante a mais (poder 3) a cada combate                                               |
| Evasão para o time                          | Surrak, Nylea, Iroas, Ghalta ("other creatures you control have trample")                                                   | `grantsEvasion`                       | Alcance evasivo na Força                                                                  |
| Tribo e "+X/+X"                             | Morophon, estandartes de tribo, Jodah; Jazal e Ashcoat (cresce com os atacantes)                                            | `anthem`, `overrun`                   | Bônus no time; overrun é rota de vitória                                                  |
| Voltar do cemitério                         | Squee, Sephiroth ("return this card"); "return up to two target … cards"                                                    | `recursion`                           | Resiliência                                                                               |
| Poder variável                              | Adeline (criaturas), Lumra e Ashaya (terrenos), Krang e Mendicant Core (artefatos), Karn ("maior custo" ≈ 3)                | `dynamicPower`                        | Poder = o que está em jogo daquele tipo; antes, poder "*" nunca atacava                   |
| Gatilhos de morte em dobro                  | Teysa Karlov, Drivnod                                                                                                       | `deathDouble`                         | O dreno por morte conta duas vezes                                                        |
| Vínculo dado ao time                        | Teysa (fichas), Odric                                                                                                       | `repeatLifegain`                      | Ganho de vida recorrente (alimenta o dreno por ganho de vida)                             |
| Cavar o topo                                | "Olhe as N do topo e ponha uma na mão/no campo" (Gilgamesh, Astor)                                                          | `draw`                                | Consistência                                                                              |
| Conjurar de graça todo turno                | Zaffai, Etali, Baral and Kari Zev                                                                                           | `ramp`                                | Mana a mais                                                                               |
| Tomar o controle de vez                     | Empress Galina, Memnarch, Dragonlord Silumgar                                                                               | `answers`                             | Interação ("até o fim do turno" não conta: é ataque emprestado)                           |
| Motores de compra                           | Rhystic Study, Phyrexian Arena, Sylvan Library, Guardian Project, Skullclamp                                                | `draw`                                | "Sempre que / no início de … compre": Consistência sem depender das funções externas      |
| Remoção sem "destruir"                      | Grave Pact, Grasp of Fate, Imprisoned in the Moon, Pacifism; dano a criatura (Lightning Bolt, Chandra)                      | `answers`                             | Interação (o dano só pelo texto, sem tags)                                                |
| Planeswalkers                               | "+N:" e "0:" repetem todo turno; "−N:" vale uma vez                                                                         | `rulesText`                           | Elspeth cria fichas todo turno; Jace compra                                               |
| Omniscience, Animate Dead, Kaya's Ghostform | conjurar de graça; voltar do cemitério                                                                                      | `ramp`, `recursion`                   |                                                                                           |

- **Sacrifício é uma escolha, não um reflexo.** Uma ficha 1/1 viva bate turno após turno, então trocá-la por 2 de dano piora a partida. A simulação só sacrifica se o que o sacrifício rende for pelo menos o que a ficha causaria atacando (~3 turnos do poder dela); 0/1 sempre compensa.
- **Um sacrifício paga uma habilidade.** Cada criatura sacrificada serve de custo para uma saída só (a melhor; as de {T}, uma vez por turno cada). Já os pagamentos por morte (Blood Artist) disparam em todos.
- **O pico de dano engana quando o deck vence antes**, porque o jogo acaba antes de o exército crescer. Para comparar planos, use o turno da vitória ou o dano por turno.
- **Simulação que não "vê" a mágica:** sem um pagador, ela não conjura mágicas sem efeito modelado. Por isso, o dano por mágica precisou de uma regra própria. Cuidado parecido vale para qualquer gatilho de "quando conjurar".

## Lacunas conhecidas (fechar aos poucos)

Atualize esta lista a cada rodada: o que entrou sai daqui; o que for achado entra. O levantamento (`--branco`) e o `arcana:top` são as fontes.

- **Leitura pelo texto, sem o Tagger (a maior, em andamento):** meça com `pnpm --filter @boramarcar/core arcana:concordancia` (as 1500 cartas mais jogadas, com o Tagger como gabarito; `-- --sinal remocao` lista todos os erros de um sinal). Em 03/12/2026, a primeira rodada levou remoção de artefato de 36% para 86% de cobertura, de encantamento de 24% para 82%, a precisão de remoção de criatura de 69% para 87% e a de varrer o campo de 41% para 88%, e a compra de 45% para 71%; nos 30 decks mais jogados sem o Tagger, o erro médio da Interação caiu de 2,2 para 1,0 ponto. A segunda rodada levou proteção de 50% para 77% de cobertura (precisão de 47% para 75%), recursão de 62% para 76%, dano direto de 56% para 65% (precisão de 60% para 100%) e saída de sacrifício de 36% para 46%; tutor, só mágicas, está em 69%. A terceira rodada levou ramp (só mágicas) a 82% de precisão e 92% de cobertura, e evasão a 86% e 84%, e achou um erro da nota: mágica com terreno atrás (Fell the Profane // Fell Mire) contava como aceleração pelo "{T}: Add" da face de terreno. A quarta rodada levou compra (só mágicas) a 90% de cobertura (96% nas 300 mais jogadas) e tutor a 85% (100% nas 300); a compra mais ampla subiu a Consistência de Radha e Kinnan. A quinta rodada levou varrer o campo a 86% de cobertura (precisão 97%), ódio ao cemitério a 85%, remoção de criatura a 76% (100% nas 300 mais jogadas) e dano (direto ou a criaturas) a 75%. Placar: todos os sinais com precisão de 75% ou mais e, nas 300 mais jogadas, cobertura de 83% ou mais, exceto ganho de vida (64%) e saída de sacrifício (67%; o Tagger também chama de saída o sacrifício de terrenos e Comida, que não alimenta os aristocratas).
- **Dobrar gatilhos de entrada** (Panharmonicon, Annie Joins Up) e de criaturas lendárias.
- **Mana:** auras de mana em terreno (Wild Growth: a cor produzida já conta como fonte; falta o "+1 por turno" no terreno), Cryptolith Rite (criaturas viram fonte), Black Market, Mana Vault.
- **Mágicas que viram permanentes:** aventuras, sagas (capítulos), cartas que transformam, omen; só as cartas preparadas (duas faces) estão cobertas.
- **Interação do oponente:** a partida é solo (sem bloqueadores, remoção ou contramágica do outro lado). Proteção e resiliência medem o deck, não a mesa.
- **Gatilhos de ataque e de dano de combate de uma carta só** (Etali, Six, Ulamog, Grenzo): cauda longa; modelar quando aparecer em queixa ou num deck do `arcana:top`.
- **Moer o oponente, provocar (goad), monarca/iniciativa:** sem modelo.
- **Cartas novas de cada coleção:** rodar `--palavras` a cada lançamento.

## Simulação (partidas solo)

- **Ela só vê o que é modelado.** Se uma mecânica decide como o deck vence, ela precisa estar na simulação, senão o turno de ouro fica alto demais. Já modelado:
  - marcadores +1/+1 que crescem e os que aumentam marcadores;
  - fichas de criatura e de artefato (todos os grupos acima), multiplicadores e cópias;
  - gatilhos de criatura entrando (dano, marcadores, vida);
  - dreno por ganho de vida;
  - o Anel;
  - veneno, dano de comandante e combo decisivo;
  - ramp e busca de terreno.
- **Ainda não modelado:**
  - mana grátis (rituais já contam; "custa {0}" e alternativos, não);
  - habilidades de mana de comandantes (Kinnan, Urza);
  - motores de compra por gatilho (fora sacrifício, landfall, ataque e dano).

  Por isso, turbo sem terrenos e mana de artefatos parecem mais lentos do que são.

- **Aproximações simples e honestas:** cada fonte recorrente vale um evento por turno, com teto de criaturas e sem oponentes. Documente a aproximação no código.

## Motor e notas

- **Combo que nunca fica pronto não é o motor.** O deck médio de um comandante de tribal traz, às vezes, uma dupla que "aparece" (Staff of Domination + Howlsquad Heavy no Krenko, Snap + Dualcaster Mage na Azula). Se a simulação nunca monta o combo e o deck tem menos de `COMBO_TUTORS` tutores, o motor vira o comandante ou a rota de vitória; o combo segue como rota extra. Com muitos tutores, o deck é montado para o combo e o limite é da simulação (Rograkh turbo).
- **Dano de comandante pesa 1,9 na Força.** Ele mata com 21 em vez de 40, então em vida equivalente vale 120/63 (como o veneno vale 4). A nota usa o pico e o dano por turno ponderados; os números mostrados na aba são o dano real.
- **Vitória é a mesa toda.** Em vida equivalente, 120 derruba os três oponentes; 21 de dano de comandante num oponente só derruba um. Um comandante sozinho precisa de 63 (21 em cada), como na mesa de verdade. O veneno do comandante com infect pesa 4 e não soma com o peso de comandante.

- **Combo só vira o motor em deck de combo:** um combo decisivo de 2 cartas, ou 4 ou mais tutores. Um combo de 3 cartas que "aparece" num deck de criaturas é rota extra, não o plano.
- **"Infinito" no Spellbook** (mana, storm, compra) é como os combos de cEDH aparecem. Conta como decisivo, mas não vira o motor sozinho.
- **Quando o motor é o comandante**, "quando o motor fica pronto" é só "quando o comandante entra". Pese pouco os indicadores que dependem disso (turno do motor, motor até o turno 6).
- **Quando um efeito novo aumenta o dano de muitos decks**, explosão e pressão podem saturar (todos no teto). Suba os tetos e reveja os cortes: o teste de calibração confere que a Força continua espalhada.
- **Mana conta, pesada pelo custo:** custo 0–1 vale mais que 2, e 2 vale mais que 3. Na mão inicial, ramp barato conta como fonte de mana; o cEDH troca terreno por mana rápida.

## Calibração

- **Fixtures:** as listas públicas ficam em `__fixtures__/reference-decks.json` e `reference-cards.json`, baixadas uma vez e compactadas. O teste `calibration.test.ts` falha se um ajuste tirar os decks das faixas.
- **Faixas pelo grupo, não por deck:** mediana do cEDH, média do pré-construído e a ordem cEDH > casual ≥ pré-construído. Os limites conhecidos do modelo ficam escritos no teste.
- **Cada correção pedida por um usuário vira um caso no teste**, com a data e o porquê. Exemplos já no teste: o Turtle Power alterado ("cowabunga") e Frodo + Sam.
- **Depois de mudar uma escala** (um indicador novo, um peso), reveja os cortes (`ARCANA_CUTS`) olhando a nota contínua de todos os decks, não só a do deck da queixa.
