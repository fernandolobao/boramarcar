import { mapScryfallCard } from '@boramarcar/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { decks } from '../schema';
import { createTestDb, createTestUser } from '../testing';
import { listDeckVersions, restoreDeckVersion } from './deck-versions';
import { createDeck, saveImportedDeck, setDeckCardProxy, setDeckLine } from './decks';

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

const card = (id: string, name: string, cmc: number, type: string) =>
  mapScryfallCard({
    id,
    name,
    cmc,
    type_line: type,
    color_identity: [],
    set: 'tst',
    collector_number: id,
    legalities: { commander: 'legal' },
  });
const sol = card('sol', 'Sol Ring', 1, 'Artifact');
const signet = card('signet', 'Arcane Signet', 2, 'Artifact');

const lineOf = async (deckId: string) =>
  (await getDeckLines(deckId)).map((l) => `${l.cardName}×${l.quantity}`).sort();
const getDeckLines = (deckId: string) =>
  db.query.deckCards.findMany({ where: (t, { eq }) => eq(t.deckId, deckId) });

describe('histórico do deck', () => {
  it('versões a cada mudança (edições seguidas juntas), só para o dono, e voltar a uma delas', async () => {
    const owner = await createTestUser(db);
    const other = await createTestUser(db);
    const deck = await createDeck(db, {
      ownerId: owner.id,
      name: 'Artefatos',
      format: 'commander',
      draft: false,
    });
    await setDeckLine(db, {
      deckId: deck.id,
      userId: owner.id,
      board: 'mainboard',
      name: 'Sol Ring',
      quantity: 1,
      proxies: 0,
      card: sol,
    });
    // Logo em seguida: entra na mesma versão.
    await setDeckLine(db, {
      deckId: deck.id,
      userId: owner.id,
      board: 'mainboard',
      name: 'Arcane Signet',
      quantity: 2,
      proxies: 0,
      card: signet,
    });

    let versions = await listDeckVersions(db, { deckId: deck.id, userId: owner.id });
    expect(versions.map((v) => v.kind)).toEqual(['edit']);
    expect(versions[0]!.current).toBe(true);
    expect(versions[0]!.changes).toEqual([
      { kind: 'added', name: 'Arcane Signet', board: 'mainboard', from: 0, to: 2 },
      { kind: 'added', name: 'Sol Ring', board: 'mainboard', from: 0, to: 1 },
    ]);
    expect(versions[0]!.metrics).toMatchObject({ totalCards: 3 });

    // Só o dono vê o histórico e volta.
    await expect(listDeckVersions(db, { deckId: deck.id, userId: other.id })).rejects.toMatchObject(
      {
        code: 'forbidden',
      },
    );

    // Volta para antes do Signet? Não há versão intermediária (juntou); volta para a mesma lista
    // depois de tirar o Sol Ring numa edição separada (outra versão, 20 min depois).
    const edit = versions[0]!;
    await db.update(decks).set({ updatedAt: new Date() }); // sem efeito no histórico
    await setDeckLine(db, {
      deckId: deck.id,
      userId: owner.id,
      board: 'mainboard',
      name: 'Sol Ring',
      quantity: 0,
      proxies: 0,
    });
    versions = await listDeckVersions(db, { deckId: deck.id, userId: owner.id });
    // Ainda dentro dos 15 min: a remoção também entrou na mesma versão.
    expect(versions).toHaveLength(1);
    expect(await lineOf(deck.id)).toEqual(['Arcane Signet×2']);

    await expect(
      restoreDeckVersion(db, { deckId: deck.id, versionId: edit.id, userId: other.id }),
    ).rejects.toMatchObject({ code: 'forbidden' });
    await restoreDeckVersion(db, { deckId: deck.id, versionId: edit.id, userId: owner.id });
    versions = await listDeckVersions(db, { deckId: deck.id, userId: owner.id });
    expect(versions.map((v) => v.kind)).toEqual(['restore', 'edit']);
    expect(versions[0]!.restoredFrom).toBe(edit.id);
  });

  it('deck de antes do histórico: a primeira mudança guarda como ele estava, e dá para voltar', async () => {
    const owner = await createTestUser(db);
    const [old] = await db
      .insert(decks)
      .values({ ownerId: owner.id, name: 'Antigo', format: 'commander' })
      .returning();
    await setDeckLine(db, {
      deckId: old!.id,
      userId: owner.id,
      board: 'mainboard',
      name: 'Sol Ring',
      quantity: 1,
      proxies: 0,
      card: sol,
    });
    await setDeckLine(db, {
      deckId: old!.id,
      userId: owner.id,
      board: 'mainboard',
      name: 'Arcane Signet',
      quantity: 1,
      proxies: 0,
      card: signet,
    });
    const versions = await listDeckVersions(db, { deckId: old!.id, userId: owner.id });
    // O deck antigo estava vazio: não há "antes" a guardar; a primeira edição abre o histórico.
    expect(versions.map((v) => v.kind)).toEqual(['edit']);
    expect(versions[0]!.changes.map((c) => `${c.kind} ${c.name}`)).toEqual([
      'added Arcane Signet',
      'added Sol Ring',
    ]);

    // Com cartas antes do histórico: o "antes" vira a versão inicial.
    const [withCards] = await db
      .insert(decks)
      .values({ ownerId: owner.id, name: 'Antigo com cartas', format: 'commander' })
      .returning();
    await setDeckLine(db, {
      deckId: withCards!.id,
      userId: owner.id,
      board: 'mainboard',
      name: 'Sol Ring',
      quantity: 1,
      proxies: 0,
      card: sol,
    });
    // Apaga o histórico para simular um deck de antes do histórico, com o Sol Ring.
    await db.execute(`delete from deck_versions where deck_id = '${withCards!.id}'`);
    await setDeckLine(db, {
      deckId: withCards!.id,
      userId: owner.id,
      board: 'mainboard',
      name: 'Sol Ring',
      quantity: 0,
      proxies: 0,
    });
    const list = await listDeckVersions(db, { deckId: withCards!.id, userId: owner.id });
    expect(list.map((v) => v.kind)).toEqual(['edit', 'start']);
    expect(list[0]!.changes).toEqual([
      { kind: 'removed', name: 'Sol Ring', board: 'mainboard', from: 1, to: 0 },
    ]);
    await restoreDeckVersion(db, {
      deckId: withCards!.id,
      versionId: list[1]!.id,
      userId: owner.id,
    });
    expect(await lineOf(withCards!.id)).toEqual(['Sol Ring×1']);
  });
});

describe('deck importado alterado aqui: desvincula da origem', () => {
  const imported = async (ownerId: string) => {
    const deck = await saveImportedDeck(db, {
      ownerId,
      deck: {
        name: 'Do Moxfield',
        source: 'moxfield',
        sourceId: 'abc',
        sourceUrl: 'https://www.moxfield.com/decks/abc',
        entries: [{ name: 'Sol Ring', quantity: 1, board: 'mainboard' }],
      },
      cards: [sol, signet],
    });
    return deck;
  };
  const sourceOf = async (deckId: string) =>
    (await db.query.decks.findFirst({ where: (t, { eq }) => eq(t.id, deckId) }))!;

  it('proxy mantém o vínculo; mudar a lista desvincula (link e id saem)', async () => {
    const owner = await createTestUser(db, { name: 'Dona' });
    const deck = await imported(owner.id);
    const [line] = await getDeckLines(deck.id);
    await setDeckCardProxy(db, {
      deckId: deck.id,
      userId: owner.id,
      deckCardId: line!.id,
      isProxy: true,
    });
    expect((await sourceOf(deck.id)).sourceUrl).toBe('https://www.moxfield.com/decks/abc');

    await setDeckLine(db, {
      deckId: deck.id,
      userId: owner.id,
      board: 'mainboard',
      name: 'Arcane Signet',
      quantity: 1,
      proxies: 0,
      card: signet,
    });
    const after = await sourceOf(deck.id);
    expect(after.sourceUrl).toBeNull();
    expect(after.sourceId).toBeNull();
    // A origem continua registrada (de onde veio), só não sincroniza mais.
    expect(after.source).toBe('moxfield');
  });

  it('voltar a uma versão também desvincula', async () => {
    const owner = await createTestUser(db, { name: 'Dono' });
    const deck = await imported(owner.id);
    const [first] = await listDeckVersions(db, { deckId: deck.id, userId: owner.id });
    await restoreDeckVersion(db, { deckId: deck.id, userId: owner.id, versionId: first!.id });
    expect((await sourceOf(deck.id)).sourceUrl).toBeNull();
  });
});
