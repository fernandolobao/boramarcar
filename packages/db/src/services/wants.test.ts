import { mapScryfallCard, type ImportedDeck } from '@boramarcar/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { createTestDb } from '../testing';
import { seedGroup } from '../test/helpers';
import { addCollectionCard } from './collection';
import { saveImportedDeck } from './decks';
import { deckNeeds, getWantsView, setWantSharing } from './wants';

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const sol = mapScryfallCard({ id: 'sol', name: 'Sol Ring', cmc: 1, type_line: 'Artifact' });
const bolt = mapScryfallCard({ id: 'bolt', name: 'Lightning Bolt', cmc: 1, type_line: 'Instant' });
const forest = mapScryfallCard({
  id: 'forest',
  name: 'Forest',
  cmc: 0,
  type_line: 'Basic Land — Forest',
});
const deck = (name: string, entries: ImportedDeck['entries']): ImportedDeck => ({
  name,
  source: 'text',
  entries,
});

describe('procuro / tenho pelos decks (17.5)', () => {
  it('falta: proxies dos publicados e, nos rascunhos, o que não tem livre (sem básicos)', async () => {
    const { owner: ana } = await seedGroup(db, 1);
    // Publicado: 1 Sol Ring de verdade (entra na coleção) e 1 Bolt proxy.
    await saveImportedDeck(db, {
      ownerId: ana.id,
      deck: deck('Pronto', [
        { name: 'Sol Ring', quantity: 1, board: 'mainboard', scryfallId: 'sol' },
        {
          name: 'Lightning Bolt',
          quantity: 1,
          board: 'mainboard',
          scryfallId: 'bolt',
          isProxy: true,
        },
      ]),
      cards: [sol, bolt],
    });
    // Rascunho: Sol Ring (a única cópia está no publicado), Bolt e 20 Forest.
    await saveImportedDeck(db, {
      ownerId: ana.id,
      draft: true,
      deck: deck('Ideia', [
        { name: 'Sol Ring', quantity: 1, board: 'mainboard', scryfallId: 'sol' },
        { name: 'Lightning Bolt', quantity: 1, board: 'mainboard', scryfallId: 'bolt' },
        { name: 'Forest', quantity: 20, board: 'mainboard', scryfallId: 'forest' },
      ]),
      cards: [sol, bolt, forest],
    });
    const needs = await deckNeeds(db, [ana.id]);
    expect(needs.map((n) => [n.deckName, n.name, n.missing]).sort()).toEqual([
      ['Ideia', 'Lightning Bolt', 1],
      ['Ideia', 'Sol Ring', 1],
      ['Pronto', 'Lightning Bolt', 1],
    ]);
    // Com uma cópia livre na coleção, o Sol Ring do rascunho deixa de faltar.
    await addCollectionCard(db, { userId: ana.id, card: sol, quantity: 1, foil: false });
    expect((await deckNeeds(db, [ana.id])).some((n) => n.name === 'Sol Ring')).toBe(false);
  });

  it('quem tem e quem procura só aparecem se compartilham; cada um vê a própria falta', async () => {
    const { players } = await seedGroup(db, 2);
    const [ana, bia] = players as [(typeof players)[0], (typeof players)[0]];
    await saveImportedDeck(db, {
      ownerId: ana.id,
      deck: deck('Da Ana', [
        { name: 'Sol Ring', quantity: 1, board: 'mainboard', scryfallId: 'sol', isProxy: true },
      ]),
      cards: [sol],
    });
    await addCollectionCard(db, { userId: bia.id, card: sol, quantity: 2, foil: false });

    // Ninguém compartilha: a Ana vê a própria falta, sem quem tem; a Bia não vê nada.
    let anaView = await getWantsView(db, ana.id);
    expect(anaView.wants).toEqual([
      expect.objectContaining({
        name: 'Sol Ring',
        missing: 1,
        decks: [expect.objectContaining({ name: 'Da Ana' })],
        haves: [],
      }),
    ]);
    expect((await getWantsView(db, bia.id)).iHave).toEqual([]);

    // A Bia compartilha: a Ana vê que a Bia tem; a Bia ainda não vê a Ana (ela não compartilha).
    await setWantSharing(db, { userId: bia.id, enabled: true });
    anaView = await getWantsView(db, ana.id);
    expect(anaView.wants[0]!.haves).toEqual([{ userId: bia.id, name: bia.name, free: 2 }]);
    expect((await getWantsView(db, bia.id)).iHave).toEqual([]);

    // A Ana também compartilha: a Bia vê que a Ana procura.
    await setWantSharing(db, { userId: ana.id, enabled: true });
    expect((await getWantsView(db, bia.id)).iHave).toEqual([
      { name: 'Sol Ring', free: 2, wantedBy: [{ userId: ana.id, name: ana.name }] },
    ]);
  });
});
