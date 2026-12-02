# Telão do torneio — desenho

Aprovado pelo dono em 02/12/2026 (opção B do protótipo, nas duas etapas).

## Por quê

Num evento (loja ou grupo), quem não está jogando quer acompanhar as mesas enquanto elas se resolvem. Uma tela projetada, com a chave e as vidas mudando, torna o torneio um evento para a sala inteira.

## O que é

`/torneio/<id>/telao`, público como a página do torneio (mesma regra de nomes: só o primeiro nome), sempre no tema escuro, com tela cheia.

- **Topo:** nome, formato, "Ao vivo", rodada ("Rodada 2 de 3" ou a etapa do top) e o tempo da rodada.
- **Esquerda:** o caminho do torneio (uma coluna por rodada; vencedor em dourado, quem perdeu riscado; a rodada atual em destaque; as rodadas do suíço que faltam como colunas vazias) e a classificação (8 primeiros).
- **Direita:** uma mesa por vez, grande, trocando a cada 8 s (em jogo primeiro), com pausa.
- Atualiza sozinho (10 s).

## Etapas

1. **Telão com os dados que já existem** (rodadas, mesas, resultados, classificação, campeão).
2. **Vida e marcadores ao vivo** (feito: `tournament_table_live`, rota `PUT …/tables/<mesa>/live`, envio do modo mesa no site e no app): o modo mesa aberto pela mesa do torneio (site e app) envia ao servidor só números (vida, veneno, dano de comandante, quem saiu e o comandante escolhido), quando muda; quem pode enviar: quem está na mesa ou organiza. A mesa em destaque mostra a vida mudando. Premissa do dono: cada mesa terá um aparelho no modo mesa.

## Fora do escopo

Chave de eliminação desenhada com linhas (o suíço não é chave; o top cut aparece como colunas por etapa), som, e configurar o tempo de troca.
