# Histórico do deck — desenho

Aprovado pelo dono em 03/12/2026 (histórico visível só para o dono).

## Por quê

Ver como o deck evoluiu (cartas e números: nota, bracket, curva…) e poder voltar a uma versão anterior.

## O que é

- **Versões automáticas:** toda mudança nas cartas registra uma versão com a lista inteira e os números do momento (mesma conta da página do deck). Edições à mão seguidas, em até 15 minutos, atualizam a mesma versão; criar, importar, sincronizar e voltar abrem uma nova. Lista igual à última não vira versão.
- **Decks de antes do histórico:** na primeira mudança, guarda como estavam (versão "Como estava antes do histórico").
- **Aba "Histórico"** na análise do deck: versões da mais nova para a mais antiga, com o que mudou em relação à anterior (entrou, saiu, quantidade, edição, foil, proxy) e os números com a diferença.
- **Voltar para uma versão:** só o dono, confirmação em dois cliques; vira uma versão nova (dá para desfazer). A coleção acompanha como numa edição à mão (só acrescenta).
- **Quem vê:** só o dono (decisão do dono), também na API.

## Como

- `deck_versions` (lista e números em jsonb), `@boramarcar/core` `history` (diferença, juntar edições), `deck-versions` no banco (registrar, listar, voltar); as funções que mudam cartas ficam envolvidas por `tracked` em `decks.ts`; a propagação de edição/foil da coleção também registra.
- API: `GET /api/v1/decks/<id>/versions`, `POST /api/v1/decks/<id>/versions/<versão>/restore`.

## Depois

A mesma aba no app (PR separado).
