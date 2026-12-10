/**
 * Relógio da aura (segundos), o mesmo para a aura e para quem acompanha as cores dela (o orbe da
 * marca). Começa num ponto qualquer do ciclo, para cada visita não abrir igual; com "reduzir
 * movimento", fica parado nesse ponto.
 */
let offset: number | null = null;
let start = 0;

export function auraClock(now: number, still = false) {
  if (offset === null) {
    offset = Math.random() * 600;
    start = now;
  }
  return offset + (still ? 0 : Math.max(0, now - start) / 1000);
}
