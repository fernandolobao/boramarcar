import { mapScryfallCard } from '@boramarcar/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { createTestDb } from '../testing';
import { seedGroup } from '../test/helpers';
import { addCollectionCard } from './collection';
import { saveImportedDeck } from './decks';
import { addWant, getWantsView, removeWant, setWantSharing } from './wants';

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const sol = mapScryfallCard({ id: 'sol', name: 'Sol Ring', cmc: 1, type_line: 'Artifact' });
const bolt = mapScryfallCard({ id: 'bolt', name: 'Lightning Bolt', cmc: 1, type_line: 'Instant' });

describe('procuro / tenho (17.5)', () => {
  it('quem tem só aparece se compartilha; cópias em decks publicados não contam', async () => {
    const { players } = await seedGroup(db, 3);
    const [ana, bia, caio] = players as [
      (typeof players)[0],
      (typeof players)[0],
      (typeof players)[0],
    ];
    // Bia tem 2 Sol Ring, 1 num deck publicado: 1 livre. Caio tem 1, mas não compartilha.
    await addCollectionCard(db, { userId: bia.id, card: sol, quantity: 1, foil: false });
    await saveImportedDeck(db, {
      ownerId: bia.id,
      deck: {
        name: 'Deck da Bia',
        source: 'text',
        entries: [{ name: 'Sol Ring', quantity: 1, board: 'mainboard', scryfallId: 'sol' }],
      },
      cards: [sol],
    });
    await addCollectionCard(db, { userId: bia.id, card: sol, quantity: 1, foil: true });
    await addCollectionCard(db, { userId: caio.id, card: sol, quantity: 1, foil: false });

    await addWant(db, { userId: ana.id, name: 'Sol Ring' });
    await addWant(db, { userId: ana.id, name: 'sol ring', quantity: 2 }); // não duplica
    let view = await getWantsView(db, ana.id);
    expect(view.sharing).toBe(false);
    expect(view.wants).toHaveLength(1);
    expect(view.wants[0]).toMatchObject({ name: 'Sol Ring', quantity: 2, haves: [] });

    await setWantSharing(db, { userId: bia.id, enabled: true });
    view = await getWantsView(db, ana.id);
    expect(view.wants[0]!.haves).toEqual([{ userId: bia.id, name: bia.name, free: 1 }]);

    // Do lado da Bia: o grupo procura Sol Ring, e ela tem 1 livre (mesmo sem compartilhar, é dela).
    const biaView = await getWantsView(db, bia.id);
    expect(biaView.iHave).toEqual([
      { name: 'Sol Ring', free: 1, wantedBy: [{ userId: ana.id, name: ana.name }] },
    ]);
    // Caio não compartilha, mas vê o que o grupo procura e ele tem.
    expect((await getWantsView(db, caio.id)).iHave[0]).toMatchObject({ name: 'Sol Ring', free: 1 });

    await expect(
      removeWant(db, { userId: bia.id, wantId: view.wants[0]!.id }),
    ).rejects.toMatchObject({ code: 'not_found' });
    await removeWant(db, { userId: ana.id, wantId: view.wants[0]!.id });
    expect((await getWantsView(db, ana.id)).wants).toEqual([]);
  });

  it('quem não é do grupo não aparece', async () => {
    const one = await seedGroup(db, 1);
    const other = await seedGroup(db, 1);
    await addCollectionCard(db, { userId: other.owner.id, card: bolt, quantity: 3, foil: false });
    await setWantSharing(db, { userId: other.owner.id, enabled: true });
    await addWant(db, { userId: one.owner.id, name: 'Lightning Bolt' });
    expect((await getWantsView(db, one.owner.id)).wants[0]!.haves).toEqual([]);
    expect((await getWantsView(db, other.owner.id)).iHave).toEqual([]);
  });
});
