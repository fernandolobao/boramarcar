# Proposta: ranking equilibrado (em espera)

**Situação:** força (ELO) implementada **só para análise** (10/12/2026); a ordem do ranking continua pelos pontos até o dono pedir a troca.

## Problema

O ranking hoje soma pontos por partida (vitória 3, empate 1, derrota 0; `computeStandings` em
`packages/core/src/ranking`). Isso favorece volume:

- quem falta a 2 encontros dificilmente alcança o pódio;
- quem joga mais partidas por noite soma mais;
- partida 1×1 vale o dobro (em média) de um pod de 4: dois colegas de casa podem marcar
  "encontros" só deles e farmar pontos (um entrega as partidas para o outro).

## Proposta D (a melhor das testadas)

1. **Desempenho acima do esperado, por partida:** num pod de _n_, vitória vale `1 − 1/n`, derrota
   `−1/n` (empate 0). Na média, todo mundo tem 0, em qualquer tamanho de mesa.
2. **Média "encolhida":** pontuação = soma ÷ (partidas + 8). As 8 partidas "neutras" impedem que
   quem jogou 3 vezes e ganhou 2 fique no topo. Faltar não tira pontos; jogar mais não dá pontos
   por si só.
3. **Mesa repetida vale menos:** a k-ésima partida com exatamente as mesmas pessoas pesa `1/k`.
4. **Só contam partidas de encontros com 3+ pessoas do grupo** (tira os 1×1 privados).
5. **Pódio exige presença em 40% dos encontros da temporada** (ainda é preciso aparecer).

## Simulação (2.000 temporadas, 10 jogadores, 10 encontros, 3 partidas por noite)

Script: [`ranking-simulacao.mjs`](ranking-simulacao.mjs) (`node docs/propostas/ranking-simulacao.mjs`).

| Jogador (habilidade, presença)                                 | Pódio hoje | Proposta D |
| -------------------------------------------------------------- | ---------- | ---------- |
| Edu (médio, farma 50 partidas 1×1 com a Duda, que entrega 80%) | **100%**   | 19%        |
| Duda (fraca, colega de casa)                                   | **75%**    | 1%         |
| Ana (forte, vai a todos)                                       | 67%        | 82%        |
| Bia (forte, falta 2)                                           | 22%        | 78%        |
| Caio (médio, joga +2 por noite)                                | 29%        | 19%        |
| Juh (forte, vai a metade)                                      | 2%         | 56%        |
| Fê (média)                                                     | 3%         | 20%        |

Na proposta D, Ana e Bia empatam (faltar 2 não pesa) e quem farmava cai para o nível dos outros
jogadores médios. Variantes mais fracas (só a média, ou mesa repetida com `1/√k`) ainda deixavam o
farm no pódio em 59–95% das temporadas.

## Explorar: ranking por ELO (10/12/2026)

Pedido do dono: testar o ELO, que outros apps de grupo de Commander usam. Na mesa de várias pessoas,
o vencedor "ganha" de cada um dos outros (pares vencedor × perdedor), com o K dividido por _n_ − 1
para um pod de 4 não valer três partidas; todos começam com 1500. O script ganhou as variantes E1–E4
e uma medida de **acerto**: a correlação (Spearman) entre a ordem do ranking e a habilidade real,
sem os dois do farm (1 = ordena todo mundo certo).

| Sistema                                           | Farm (Edu) no pódio | Ana | Bia | Juh (vai a metade) | Acerto |
| ------------------------------------------------- | ------------------- | --- | --- | ------------------ | ------ |
| Atual (soma 3/1/0)                                | **100%**            | 67% | 22% | 2%                 | 0,62   |
| D (proposta acima)                                | 19%                 | 82% | 78% | 56%                | 0,63   |
| E1: ELO puro, K 32                                | **87%**             | 74% | 66% | 39%                | 0,68   |
| E1b: ELO puro, farm espalhado na temporada        | **80%**             | 75% | 65% | 43%                | 0,68   |
| E2: ELO puro, K 16                                | **98%**             | 74% | 64% | 34%                | 0,68   |
| E3: ELO + só encontros com 3+ + 40% dos encontros | 20%                 | 84% | 78% | 51%                | 0,64   |
| E4: E3 + mesa repetida 1/k                        | 20%                 | 82% | 77% | 51%                | 0,63   |

O que a simulação mostra:

- **O ELO sozinho não resolve o farm.** Ganhar de alguém mais fraco vale pouco, mas 50 partidas
  valem muito pouco 50 vezes; com K menor o farm fica ainda mais estável no topo.
- **Com as mesmas travas (E3), ELO e D empatam:** o farm cai para o nível dos médios e os fortes
  ficam no pódio. A mesa repetida quase não muda nada no ELO (E4), porque ganhar da mesma pessoa
  de novo já rende menos.
- **Sem a régua de presença, os dois ordenam melhor a habilidade** (acerto 0,68–0,69): a régua de
  40% tira do pódio quem joga bem mas vai pouco. É uma escolha (premiar presença), não um erro.
- **O ELO é sequencial:** a mesma temporada dá notas diferentes conforme a ordem das partidas,
  e corrigir uma partida antiga obriga a recalcular tudo dali para frente (dá, mas é mais trabalho).

O que o ELO traz de bom, além da ordem:

- **Um número que se explica numa partida:** "+14 por vencer a Ana (1620)". Ganhar de quem está em
  cima vale mais, e isso aparece na hora no fim da partida, no modo mesa.
- **ELO por deck** (além do de cada pessoa): mostra quais decks estão fortes demais para o grupo,
  e conversa com a "mesa equilibrada" da Fase 17 e com o Bracket Arcana.
- **Não zera com a temporada:** a força continua de uma temporada para a outra (o pódio da
  temporada pode continuar com a proposta D).

**Sugestão para decidir:** ordem do pódio da temporada pela **proposta D** (simples de explicar e
igual em qualquer ordem de partidas) e o **ELO com as travas do E3 como "força"**, de cada pessoa e
de cada deck, que não zera e aparece em "+N / −N" no fim de cada partida. A alternativa é usar o E3
também para o pódio (resultado parecido), aceitando a dependência da ordem.

**Decisão do dono (10/12/2026):** seguir a sugestão: pódio da temporada pela proposta D e ELO
(com as travas do E3) como "força" de cada pessoa e de cada deck. Respostas (10/12/2026):

- **Sem régua de presença.** Na simulação (D0 e E0), o farm continua fora do pódio (18–19%) e a
  ordem acerta melhor a habilidade (0,68 contra 0,63 com a régua): quem joga bem e vai a metade
  dos encontros chega ao pódio em 60–67% das temporadas.
- **Os pontos 3/1/0 continuam como coluna**; a ordem passa a ser a da proposta D (sem a régua).
- **Começa na próxima temporada**: a atual termina com as regras de hoje.

| Sistema (sem régua de presença)          | Farm (Edu) no pódio | Ana | Bia | Juh | Acerto |
| ---------------------------------------- | ------------------- | --- | --- | --- | ------ |
| D0: D sem régua                          | 18%                 | 82% | 76% | 67% | 0,68   |
| E0: ELO + só encontros com 3+, sem régua | 19%                 | 83% | 76% | 60% | 0,68   |

Pronto para implementar: pódio pela D0 e o ELO (E0) como "força" de cada pessoa e de cada deck.

**Nova decisão do dono (10/12/2026): primeiro o ELO só para análise.** O ranking continua pela soma
de pontos de hoje; a troca da ordem (D0) fica para quando o dono pedir. Implementado neste PR:

- `computeElo`/`eloGames` (`packages/core/src/ranking/elo.ts`): variante E0 (pares vencedor ×
  perdedor, K 32 ÷ (_n_ − 1), início 1500, só encontros com 3+ pessoas, histórico todo do grupo,
  "provisória" com menos de 5 partidas). Mesmo resultado em qualquer ordem da lista (entra pela data).
- `getGroupElo` (pessoas e decks; deck privado só para o dono) e `GET /groups/:id/elo`.
- Seção "Força (ELO)" no Ranking (site e app), abaixo da tabela de pontos, com a explicação à
  vista e "Como funciona" (regras e exemplo); a lista de decks fica recolhida. Ajuda `forca-elo`.
- Fica para depois: o "+N / −N" no fim da partida (modo mesa) e a força na página do deck.

## Para decidir

- 40% dos encontros é a régua certa? (Juh, que vai a metade, chega ao pódio em 56%.)
- Os pontos 3/1/0 (e os do torneio) continuam visíveis como coluna, com a ordem pelo desempenho?
- Vale para a temporada atual ou só a partir da próxima?
- ELO: só como "força" (pessoa e deck) ao lado do pódio da proposta D, ou também para ordenar o pódio?
- ELO por deck aparece para todo o grupo ou só para o dono do deck?
