import { describe, expect, it } from 'vitest';
import referenceCards from './__fixtures__/reference-cards.json';
import referenceDecks from './__fixtures__/reference-decks.json';
import { scoreArcana, type ArcanaAxis, type ArcanaResult } from './score';
import type { SimCardInput } from './simulate';

/**
 * Calibração do Bracket Arcana com listas públicas (baixadas uma vez, em `__fixtures__`): cinco
 * de cEDH, seis casuais (brackets 2 e 3), cinco pré-construídos recentes da Wizards e o "Turtle
 * Power!" (marcadores +1/+1 e ataque), puro e alterado com um combo de 3 cartas, e Frodo + Sam
 * (ganho de vida, Comida e o Anel), pré-construído e melhorado. O teste
 * falha se um ajuste de pesos ou cortes tirar os decks das faixas esperadas.
 *
 * Limites conhecidos (a simulação não vê tudo): o turbo sem terrenos (Rograkh) e a mana de
 * artefatos do Urza parecem mais lentos do que são; por isso as faixas de cEDH valem para a
 * mediana do grupo e para os decks mais redondos (Tymna/Thrasios e Breya), não para cada um.
 */
const byName = new Map<string, SimCardInput>();
for (const card of referenceCards as SimCardInput[]) {
  byName.set(card.name, card);
  byName.set(card.name.split(' // ')[0]!, card);
}
const card = (name: string) => byName.get(name) ?? byName.get(name.split(' // ')[0]!);

type Kind = 'cedh' | 'casual' | 'precon';
const results = (
  referenceDecks as {
    label: string;
    kind: Kind;
    commanders: string[];
    main: { name: string; quantity: number }[];
    combos: Parameters<typeof scoreArcana>[0]['combos'];
  }[]
).map((deck) => {
  const commanders = deck.commanders.map(card).filter((c): c is SimCardInput => Boolean(c));
  const library = deck.main.flatMap((e) => {
    const c = card(e.name);
    return c ? Array.from({ length: e.quantity }, () => c) : [];
  });
  const colorIdentity = [
    ...new Set(commanders.flatMap((c) => (c as { colorIdentity?: string[] }).colorIdentity ?? [])),
  ];
  return {
    label: deck.label,
    kind: deck.kind,
    result: scoreArcana({ commanders, library, combos: deck.combos, colorIdentity }),
  };
});

const score = (r: ArcanaResult, axis: ArcanaAxis) => r.axes.find((a) => a.axis === axis)!.score;
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};
const of = (kind: Kind, axis: ArcanaAxis) =>
  results.filter((r) => r.kind === kind).map((r) => score(r.result, axis));
const get = (label: string) => results.find((r) => r.label.startsWith(label))!.result;

describe('Bracket Arcana: calibração com listas públicas', () => {
  it('as listas estão completas (100 cartas, cartas encontradas)', () => {
    expect(results).toHaveLength(20);
    for (const deck of referenceDecks as {
      label: string;
      commanders: string[];
      main: { name: string; quantity: number }[];
    }[]) {
      const total = deck.commanders.length + deck.main.reduce((n, e) => n + e.quantity, 0);
      expect(total, deck.label).toBe(100);
      for (const name of [...deck.commanders, ...deck.main.map((e) => e.name)])
        expect(card(name), `${deck.label}: ${name}`).toBeDefined();
    }
  });

  it('pré-construídos ficam no meio: média das seis notas entre 3 e 6', () => {
    for (const r of results.filter((x) => x.kind === 'precon')) {
      const mean = r.result.axes.reduce((n, a) => n + a.score, 0) / 6;
      expect(mean, r.label).toBeGreaterThanOrEqual(3);
      expect(mean, r.label).toBeLessThanOrEqual(6);
    }
  });

  it('cEDH: Velocidade 8+ na mediana; os mais redondos com Consistência 8+', () => {
    expect(median(of('cedh', 'speed'))).toBeGreaterThanOrEqual(8);
    for (const label of ['Tymna', 'Breya']) {
      expect(score(get(label), 'speed'), label).toBeGreaterThanOrEqual(8);
      expect(score(get(label), 'consistency'), label).toBeGreaterThanOrEqual(8);
    }
  });

  it('a ordem faz sentido: cEDH > casual > pré-construído em Velocidade', () => {
    expect(median(of('cedh', 'speed'))).toBeGreaterThan(median(of('casual', 'speed')));
    expect(median(of('casual', 'speed'))).toBeGreaterThanOrEqual(median(of('precon', 'speed')));
    for (const axis of ['consistency', 'protection'] as const)
      expect(median(of('cedh', axis)), axis).toBeGreaterThan(median(of('precon', axis)));
  });

  it('o motor dos decks de cEDH é combo', () => {
    for (const r of results.filter((x) => x.kind === 'cedh'))
      expect(r.result.engine.source, r.label).toBe('combo');
  });

  it('deck de ataque com marcadores: combo de 3 cartas sem tutores não vira o motor', () => {
    // Pedido do dono (03/12/2026): o plano é crescer as criaturas e atacar, não o combo.
    const cowabunga = get('Cowabunga');
    expect(cowabunga.engine.source).toBe('commander');
    expect(score(cowabunga, 'speed')).toBeGreaterThanOrEqual(6);
    expect(score(cowabunga, 'power')).toBeGreaterThanOrEqual(6);
    // O combo continua contando como rota a mais (Resiliência), mesmo sem ser o motor.
    expect(
      cowabunga.axes
        .find((a) => a.axis === 'resilience')!
        .indicators.find((i) => i.key === 'winRoutes')!.value,
    ).toBeGreaterThanOrEqual(2);
  });

  it('Frodo + Sam: ganho de vida, Comida e o Anel contam na Força', () => {
    // Pedido do dono (03/12/2026): "the Ring tempts you" e o dreno por ganho de vida.
    // Relativo (não depende da escala): o melhorado bate bem mais que o pré-construído.
    const improved = score(get('Frodo + Sam (melhorado)'), 'power');
    const precon = score(get('Frodo + Sam (Food'), 'power');
    expect(improved).toBeGreaterThanOrEqual(6);
    expect(improved - precon).toBeGreaterThanOrEqual(2);
  });

  it('fichas e gatilhos de entrada: a escala de Força não satura', () => {
    // Pedido do dono (03/12/2026): fichas (Tesouro, Comida, Mutagen, Planeta…), cópias e
    // gatilhos de entrada. Com eles, explosão e pressão não podem ficar todas no teto.
    const powers = results.map((r) => score(r.result, 'power'));
    expect(new Set(powers).size).toBeGreaterThanOrEqual(5);
    expect(median(of('precon', 'power'))).toBeLessThanOrEqual(6);
  });
});
