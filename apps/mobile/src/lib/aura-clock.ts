/**
 * Ponto de partida do relógio da aura (segundos), o mesmo para a aura e para o orbe da marca,
 * que acompanha as cores dela. Sorteado uma vez por abertura do app, para não abrir sempre igual.
 * O relógio é `AURA_OFFSET + frame.timestamp / 1000` (o `timestamp` do Reanimated é o mesmo
 * para todos os quadros); com "reduzir movimento", fica parado em `AURA_OFFSET`.
 */
export const AURA_OFFSET = Math.random() * 600;
