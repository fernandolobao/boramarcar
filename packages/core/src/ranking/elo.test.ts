import { describe, expect, it } from 'vitest';
import { computeElo, ELO_START, eloGames, type EloGame } from './elo';

const at = (i: number) => new Date(Date.UTC(2026, 0, 1 + i));
const pod = (
  i: number,
  winner: string,
  others: string[],
  eventId = 'e1',
  decks: Record<string, string> = {},
): EloGame => ({
  gameId: `g${i}`,
  eventId,
  playedAt: at(i),
  players: [
    { userId: winner, result: 'win', deckId: decks[winner] ?? null },
    ...others.map((u) => ({ userId: u, result: 'loss' as const, deckId: decks[u] ?? null })),
  ],
});
const byPerson = (games: EloGame[]) => computeElo(games, (p) => p.userId);

describe('força (ELO)', () => {
  it('pod de 4: quem vence sobe 16, o mesmo que vencer um 1×1 (K 32 ÷ 3 por par); cada perdedor cai 5', () => {
    const r = byPerson([pod(1, 'ana', ['bia', 'caio', 'duda'])]);
    expect(r.get('ana')).toMatchObject({ rating: ELO_START + 16, games: 1, wins: 1, last: 16 });
    expect(r.get('bia')).toMatchObject({ rating: ELO_START - 5, last: -5, provisional: true });
  });

  it('a soma das forças não muda (o que um ganha, outros perdem)', () => {
    const games = [
      pod(1, 'ana', ['bia', 'caio', 'duda']),
      pod(2, 'bia', ['ana', 'caio']),
      pod(3, 'caio', ['ana', 'bia', 'duda']),
    ];
    const total = [...byPerson(games).values()].reduce((s, r) => s + r.rating, 0);
    expect(Math.abs(total - 4 * ELO_START)).toBeLessThanOrEqual(2);
  });

  it('vencer quem é mais forte rende mais', () => {
    const base = [1, 2, 3].map((i) => pod(i, 'ana', ['bia', 'caio']));
    const beatStrong = byPerson([...base, pod(4, 'caio', ['ana', 'bia'])]).get('caio')!.last;
    const beatWeak = byPerson([pod(4, 'caio', ['bia', 'duda'])]).get('caio')!.last;
    expect(beatStrong).toBeGreaterThan(beatWeak);
  });

  it('encontro com só duas pessoas não conta (tira o farm 1×1)', () => {
    const games = [pod(1, 'edu', ['duda'], 'casa'), pod(2, 'edu', ['duda'], 'casa')];
    expect(eloGames(games)).toHaveLength(0);
    expect(byPerson(games).size).toBe(0);
  });

  it('não depende da ordem da lista (as partidas entram pela data)', () => {
    const games = [
      pod(1, 'ana', ['bia', 'caio']),
      pod(2, 'bia', ['ana', 'caio']),
      pod(3, 'caio', ['ana', 'bia']),
    ];
    expect(byPerson([...games].reverse())).toEqual(byPerson(games));
  });

  it('por deck: só os decks da mesa, e a força deixa de ser provisória com 5 partidas', () => {
    const decks = { ana: 'd-ana', bia: 'd-bia', caio: 'd-caio' };
    const games = [1, 2, 3, 4, 5].map((i) => pod(i, 'ana', ['bia', 'caio'], 'e1', decks));
    const r = computeElo(games, (p) => p.deckId ?? null);
    expect(r.get('d-ana')).toMatchObject({ games: 5, wins: 5, provisional: false });
    expect(r.get('d-ana')!.rating).toBeGreaterThan(ELO_START);
  });
});
