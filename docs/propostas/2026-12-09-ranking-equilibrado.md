# Proposta: ranking equilibrado (em espera)

**Situação:** proposta, **não implementada**. O dono pediu para guardar e decidir depois (09/12/2026).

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

## Para decidir

- 40% dos encontros é a régua certa? (Juh, que vai a metade, chega ao pódio em 56%.)
- Os pontos 3/1/0 (e os do torneio) continuam visíveis como coluna, com a ordem pelo desempenho?
- Vale para a temporada atual ou só a partir da próxima?
