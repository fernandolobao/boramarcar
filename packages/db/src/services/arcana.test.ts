import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { createTestDb } from '../testing';
import { seedGroup } from '../test/helpers';
import { getDeckArcanaData, setDeckArcanaEngine } from './arcana';
import { saveImportedDeck } from './decks';

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

describe('Bracket Arcana: motor escolhido pelo dono', () => {
  it('só o dono ajusta, só com cartas do deck; null volta ao automático', async () => {
    const { players } = await seedGroup(db, 2);
    const [owner, other] = players as [(typeof players)[0], (typeof players)[0]];
    const deck = await saveImportedDeck(db, {
      ownerId: owner.id,
      deck: {
        name: 'Combo',
        source: 'text',
        format: 'commander',
        entries: [
          { name: "Thassa's Oracle", quantity: 1, board: 'mainboard' },
          { name: 'Demonic Consultation', quantity: 1, board: 'mainboard' },
          { name: 'Island', quantity: 1, board: 'sideboard' },
        ],
      },
      cards: [],
    });

    expect(
      (await getDeckArcanaData(db, { deckId: deck.id, viewerId: owner.id })).engineOverride,
    ).toBeNull();
    await setDeckArcanaEngine(db, {
      deckId: deck.id,
      userId: owner.id,
      cards: ["Thassa's Oracle", 'Demonic Consultation', "Thassa's Oracle"],
    });
    expect(
      (await getDeckArcanaData(db, { deckId: deck.id, viewerId: owner.id })).engineOverride,
    ).toEqual(["Thassa's Oracle", 'Demonic Consultation']);

    // Fora do deck (ou só na reserva) e lista vazia: inválido.
    for (const cards of [['Black Lotus'], ['Island'], []])
      await expect(
        setDeckArcanaEngine(db, { deckId: deck.id, userId: owner.id, cards }),
      ).rejects.toMatchObject({ code: 'invalid_input' });
    // Outra pessoa (mesmo vendo o deck): não ajusta.
    await expect(
      setDeckArcanaEngine(db, { deckId: deck.id, userId: other.id, cards: ["Thassa's Oracle"] }),
    ).rejects.toMatchObject({ code: expect.stringMatching(/forbidden|not_found/) });

    await setDeckArcanaEngine(db, { deckId: deck.id, userId: owner.id, cards: null });
    expect(
      (await getDeckArcanaData(db, { deckId: deck.id, viewerId: owner.id })).engineOverride,
    ).toBeNull();
  });
});
