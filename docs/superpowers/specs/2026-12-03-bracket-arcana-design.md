# Bracket Arcana — desenho

Pedido do dono em 03/12/2026. Decisões dele: seis eixos de 1 a 10; nova aba "Bracket Arcana" ao lado de "Bracket", atrás de uma flag da Vercel com lista de e-mails; o motor do deck é **detectado automaticamente, com ajuste opcional do dono**.

## Por quê

O bracket oficial (Wizards) mede o que o deck **pode** jogar: Game Changers, combos de duas cartas, turnos extras, destruição de terrenos. Ele não diz **como** o deck joga nem como é jogado contra ele. Muitos jogadores não gostam de resumir o deck a um número de 1 a 5. O Bracket Arcana complementa o oficial (não o substitui) com um retrato em seis eixos, cada um com o porquê.

## Objetivos e limites

- Seis notas de 1 a 10 por deck de Commander: Velocidade, Força, Interação, Proteção, Resiliência e Consistência.
- Cada nota mostra de onde veio: as cartas e as contas (como a nota atual já faz). Sem caixa-preta.
- Funciona para todo deck sem a pessoa fazer nada (motor automático); o dono pode corrigir o motor.
- **Não é** um substituto do bracket oficial nem uma promessa de precisão: são estimativas a partir da lista. Lê o texto das cartas e erra em algumas; o porquê visível deixa a pessoa julgar.
- Só Commander no começo (os indicadores e a calibração são do formato).

## Dados

Já temos por carta: texto de regras, tipo, CMC, cores, mana produzida, Game Changer e as funções do Scryfall Tagger (ramp, compra, remoção, wipe, tutor, proteção, recursão, anulação); por deck: combos do Commander Spellbook com o que produzem (`feature.name`), curva, base de mana e probabilidade da mão inicial.

A acrescentar:

1. **Poder, resistência e palavras-chave** (campos `power`, `toughness`, `keywords` do Scryfall) no cache de cartas (`cards`), com migração; preenchidos na próxima atualização de cada carta (o refresh diário já existe).
2. **Mais tags do Tagger por carta**, guardadas no cache (só cartas sem tag consultam o Scryfall): `creature-removal`, `artifact-removal`, `enchantment-removal`, `planeswalker-removal`, `sweeper`, `counterspell`, `hand-disruption`, `graveyard-hate`, `burn`, `evasion`, `extra-combat`, `overrun`, `anthem`, `combat-trick`, `win-condition`, `recursion`, `self-mill`, `sacrifice-outlet`, `protects-creature`, `protects-permanent`, `lifegain`, `fog`, `pillowfort`, `tax`, `tutor-creature`. Todas conferidas em 03/12/2026 (existem e têm cartas). O que não tem tag (ex.: dar indestrutível, travas específicas) vem de padrões no texto de regras, com testes em cartas reais.

## O motor (plano principal)

Automático, nesta ordem:

1. **Combo que vence:** o combo do Spellbook presente no deck cujo resultado é "vencer o jogo", dano/perda de vida infinitos ou equivalente; se houver vários, o de menos peças.
2. **Comandante como peça central:** se o comandante compra, gera mana, é peça de combo ou é a fonte de vitória (dano de comandante, voltron: muitos equipamentos/auras).
3. **Rota de vitória principal:** as cartas que mais aparecem nas rotas de vitória (vitória alternativa, `overrun`, `extra-combat`, `burn` em massa).

O dono pode marcar ou desmarcar cartas como "motor" na aba; a escolha fica salva no deck e vale no lugar da automática (com "voltar ao automático").

## Os seis eixos

Cada eixo junta indicadores com pesos, numa nota contínua de 0 a 1 que vira 1 a 10 por cortes calibrados (ver Calibração). Os números abaixo são o ponto de partida.

### Velocidade — quando o plano acontece

- **Turno do motor:** em que turno, em média, todas as peças do motor estão em jogo.
- **Turno de ouro:** em que turno o deck venceria sem interação.
- Os dois vêm de uma **simulação de partidas solo** (ver Simulador), com mediana dos resultados. A nota cai com o turno: turno 3 ou antes ≈ 10, turno 12 ou depois ≈ 1.

### Força — o tamanho dos golpes e se eles passam

- **Explosão:** o maior dano num turno na simulação (poder das criaturas em jogo, golpe duplo, combate extra, `overrun`/`anthem`, dano direto), com bônus se houver combo de dano/perda de vida infinitos.
- **Alcance:** de que tipo é o dano, do mais fácil ao mais difícil de bloquear: combate sem evasão < combate com evasão (`evasion`) < dano direto (`burn`) < perda de vida < veneno/dano de comandante < vitória alternativa (`win-condition`). Vale a mistura do deck.
- **Pressão:** o ritmo até a vitória (dano médio por turno a partir do turno do motor).
- Força = média ponderada (explosão 40%, alcance 30%, pressão 30%).

### Interação — quanto o deck responde

- Cobertura de cinco ameaças: **criatura** (`creature-removal`), **mesa larga** (`sweeper`), **artefato** (`artifact-removal`), **encantamento** (`enchantment-removal`), **pilha ou mão** (`counterspell`, `hand-disruption`).
- Cada tipo conta até um teto (ex.: 4 respostas a criatura já cobrem; a 10ª vale pouco); respostas instantâneas e baratas (CMC ≤ 2) pesam mais; cartas que cobrem vários tipos contam em todos.
- A nota premia **cobrir os cinco** mais do que acumular num só.

### Proteção — o motor e os pontos de vida

- **Do motor:** cartas que protegem as peças do motor (`protects-creature`, `protects-permanent`, anulações, dar indestrutível/hexproof pelo texto), com peso maior se forem instantâneas.
- **Da vida:** bloqueadores (criaturas com resistência ≥ 3 ou com alcance/vigilância), ganho de vida (`lifegain`), fogs (`fog`) e travas de ataque (`pillowfort`, `tax`).
- Proteção = motor 60% + vida 40%.

### Resiliência — quão difícil é desligar o plano

- **Rotas de vitória:** quantas rotas distintas (combo, combate, dano direto/dreno, vitória alternativa) têm peças suficientes no deck.
- **Dependência do comandante:** quanto do plano passa pelo comandante (ele é peça do motor? quantas cartas dependem dele pelo texto?). Mais dependência, menos resiliência.
- **Redundância:** peças que fazem o mesmo papel do motor (outro combo, outra fonte da mesma função) e recursão (`recursion`, `self-mill` com retorno).
- **Travas:** cartas que travam o jogo (`tax` e padrões de trava no texto), que tornam o plano difícil de parar depois de montado.

### Consistência — com que frequência o plano acontece

- **Chance de montar o motor** até o turno 6 (simulação; tutores contam como "qualquer peça").
- **Compra e busca:** densidade de compra (`draw`) e tutores (`tutor`, `tutor-creature`).
- **Base de mana:** a análise que já existe (terrenos, fontes por cor, mão inicial com 2 a 5 terrenos).

## Simulador de partidas solo

Simulação simplificada, no servidor (a análise do deck já roda em segundo plano), com ~2.000 partidas por deck e semente fixa (o resultado não muda a cada abertura):

- Comandante na zona de comando; 99 cartas embaralhadas; mão de 7 com mulligan (mantém com 2 a 5 terrenos; até dois mulligans).
- A cada turno: compra; um terreno (prioriza o que gera a cor que falta); conjura na ordem ramp → compra → peças do motor/comandante → tutores (buscam a peça do motor que falta) → criaturas e ameaças, enquanto houver mana (fontes de mana pelo `producedMana`, com cores).
- Dano por turno: criaturas que já estavam em jogo (ou com ímpeto), poder com golpe duplo/combate extra/`overrun`/`anthem`, mais dano direto. Alvo: 120 de vida (três oponentes) ou 21 de comandante num oponente.
- Combo que vence: venceria no turno em que as peças estão em jogo e há mana para ativar.
- Limite de 15 turnos. Saídas: turno do motor, turno de ouro, maior dano num turno, dano por turno e chance de motor até o turno 6.
- Fora do modelo (de propósito): interação dos oponentes, escolhas complexas, efeitos raros. Por isso é "turno de ouro", não previsão de partida real.

## Calibração

Conjunto de decks de referência, guardado no repositório (listas de texto) e com as notas esperadas por eixo:

- Decks pré-construídos recentes (esperado ≈ 3 a 5 na maioria dos eixos).
- Decks de cEDH conhecidos (esperado ≈ 8 a 10 em Velocidade e Consistência).
- Decks casuais típicos (bracket 2 e 3).

Os cortes de cada eixo são ajustados para esses decks caírem nas faixas esperadas; um teste roda o algoritmo em todos e falha se algum sair da faixa (evita que um ajuste quebre outro).

## Interface

- Aba **"Bracket Arcana"** ao lado de "Bracket" na análise do deck, só com a flag ligada.
- Hexágono (gráfico de radar) com os seis eixos, e a nota de cada um em texto.
- Cada eixo abre "como chegamos aqui": os indicadores, as cartas que contaram e, na Velocidade, os turnos da simulação.
- "Motor do deck": as cartas detectadas, com "ajustar" para o dono.
- Aviso curto: "complementa o bracket oficial; é uma estimativa pela lista".

## Flag

- Flag da Vercel `arcana-bracket`, avaliada pelo **e-mail** da pessoa (identify com `user.email`), com a lista de e-mails na regra da flag. Variável de ambiente de reserva `FLAG_ARCANA_EMAILS` (lista separada por vírgula), como as flags por grupo.
- Quem vê: quem tem a flag e pode ver o deck. A API das notas também confere a flag.

## Fases (PRs separados)

1. **Dados:** poder, resistência e palavras-chave no cache; tags novas do Tagger por carta. Sem mudança visível.
2. **Classificadores:** indicadores por carta (tipos de remoção, dano, proteção, travas, rotas), pelo Tagger e pelo texto, com testes em ~150 cartas reais.
3. **Simulador** de partidas solo, com testes em decks pequenos de resultado conhecido.
4. **Motor e notas:** motor automático (e ajuste do dono, salvo no deck), os seis eixos, calibração e o teste dos decks de referência.
5. **Aba e flag:** interface, flag por e-mail, ajuda, novidade (só quando liberar para todos), acessibilidade.

## Riscos

- Texto das cartas é variado: classificadores erram. Mitigação: Tagger primeiro, texto depois, porquê visível, testes em cartas reais.
- Simulação é aproximada: comunicar como estimativa.
- Custo de consultas ao Scryfall: tags por carta ficam no cache; só cartas novas consultam.
- Calibração depende de bons decks de referência; ajustar com o uso.

## O que fica para quem implementa

Pesos finos, cortes exatos (saem da calibração), padrões de texto e o formato do gráfico.
