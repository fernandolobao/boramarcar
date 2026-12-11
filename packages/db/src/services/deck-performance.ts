import { deckPerformance, DomainError, type DeckGame } from '@boramarcar/core';
import { and, eq, inArray } from 'drizzle-orm';
import type { Database } from '../client';
import { decks, gamePlayers, games, groupMembers } from '../schema';
import { deckCommanderNames, hiddenDeckIds, sharesGroup } from './decks';

/** O deck aparece para quem vê? Mesma regra da página do deck (dono, público ou do grupo). */
async function canSeeDeck(db: Database, deckId: string, viewerId: string) {
  const [deck] = await db
    .select({ ownerId: decks.ownerId, visibility: decks.visibility, status: decks.status })
    .from(decks)
    .where(eq(decks.id, deckId))
    .limit(1);
  if (!deck) return false;
  if (deck.ownerId === viewerId) return true;
  if (deck.status === 'draft' || deck.visibility === 'private') return false;
  return deck.visibility === 'public' || sharesGroup(db, deck.ownerId, viewerId);
}

/**
 * Desempenho de um deck nas partidas (17.9), visto por `viewerId`: só as partidas dos grupos de
 * quem está vendo (nada de outros grupos vaza) e só os comandantes de oponentes cujos decks a
 * pessoa pode ver. O deck em si precisa estar visível para ela.
 */
export async function getDeckPerformance(
  db: Database,
  input: { deckId: string; viewerId: string },
) {
  if (!(await canSeeDeck(db, input.deckId, input.viewerId))) {
    throw new DomainError('not_found', 'Deck não encontrado');
  }
  const myGroups = (
    await db
      .select({ groupId: groupMembers.groupId })
      .from(groupMembers)
      .where(eq(groupMembers.userId, input.viewerId))
  ).map((g) => g.groupId);
  if (!myGroups.length) return deckPerformance([]);

  const mine = await db
    .select({
      gameId: games.id,
      playedAt: games.playedAt,
      winningTurn: games.winningTurn,
      firstPlayerId: games.firstPlayerId,
      pilotId: gamePlayers.userId,
      result: gamePlayers.result,
      mulligans: gamePlayers.mulligans,
    })
    .from(gamePlayers)
    .innerJoin(games, eq(games.id, gamePlayers.gameId))
    .where(and(eq(gamePlayers.deckId, input.deckId), inArray(games.groupId, myGroups)));
  if (!mine.length) return deckPerformance([]);

  const everyone = await db
    .select({ gameId: gamePlayers.gameId, userId: gamePlayers.userId, deckId: gamePlayers.deckId })
    .from(gamePlayers)
    .where(
      inArray(
        gamePlayers.gameId,
        mine.map((g) => g.gameId),
      ),
    );
  const opponentDecks = [
    ...new Set(everyone.flatMap((p) => (p.deckId && p.deckId !== input.deckId ? [p.deckId] : []))),
  ];
  const [hidden, commanders] = await Promise.all([
    hiddenDeckIds(db, opponentDecks, input.viewerId),
    deckCommanderNames(db, opponentDecks),
  ]);
  const label = (deckId: string | null) => {
    if (!deckId || deckId === input.deckId || hidden.has(deckId)) return null;
    const names = commanders.get(deckId);
    return names?.length ? names.join(' & ') : null;
  };

  const rows: DeckGame[] = mine.map((g) => {
    const table = everyone.filter((p) => p.gameId === g.gameId);
    return {
      gameId: g.gameId,
      playedAt: g.playedAt,
      result: g.result,
      players: table.length,
      winningTurn: g.winningTurn,
      onThePlay: g.firstPlayerId ? g.firstPlayerId === g.pilotId : null,
      mulligans: g.mulligans,
      opponents: table
        .filter((p) => p.userId !== g.pilotId)
        .flatMap((p) => {
          const l = label(p.deckId);
          return l ? [l] : [];
        }),
    };
  });
  return deckPerformance(rows);
}
