import { describe, expect, it } from 'vitest';
import { cardNameKey, fetchPrintedNamesPage, printedNameVariants } from './card-names';

describe('nomes impressos', () => {
  it('a chave ignora acentos, maiúsculas e pontuação (como a LigaMagic exporta)', () => {
    expect(cardNameKey('Áugure Cadáver')).toBe(cardNameKey('Augure Cadaver'));
    expect(cardNameKey('Barão da Morte')).toBe('barao da morte');
    expect(cardNameKey('Comandante de Guerra Morto-Vivo')).toBe('comandante de guerra morto vivo');
    expect(cardNameKey("Kaya's Ghostform")).toBe('kaya s ghostform');
  });

  it('variações de duas faces: o nome inteiro e cada face', () => {
    expect(printedNameVariants('Frente // Verso')).toEqual(['Frente // Verso', 'Frente', 'Verso']);
    expect(printedNameVariants('Anel Solar')).toEqual(['Anel Solar']);
  });

  it('lê uma página de impressões em português (com faces) e diz se há mais', async () => {
    const fetchMock = async () =>
      Response.json({
        has_more: true,
        data: [
          { name: 'Sol Ring', printed_name: 'Anel Solar' },
          {
            name: 'Delver of Secrets // Insectile Aberration',
            card_faces: [
              { name: 'Delver of Secrets', printed_name: 'Desbravador de Segredos' },
              { name: 'Insectile Aberration', printed_name: 'Aberração Insetoide' },
            ],
          },
        ],
      });
    const page = await fetchPrintedNamesPage(1, { fetch: fetchMock });
    expect(page.hasMore).toBe(true);
    expect(page.names).toEqual([
      { printed: 'Anel Solar', name: 'Sol Ring' },
      { printed: 'Desbravador de Segredos', name: 'Delver of Secrets // Insectile Aberration' },
      { printed: 'Aberração Insetoide', name: 'Delver of Secrets // Insectile Aberration' },
    ]);
  });
});

describe('texto impresso em português', () => {
  it('a página traz nome, tipo e texto impressos por carta; sem texto impresso, fica de fora', async () => {
    const fetchMock = async () =>
      Response.json({
        has_more: false,
        data: [
          {
            id: 'p1',
            oracle_id: 'o1',
            released_at: '2021-06-18',
            name: 'Sol Ring',
            printed_name: 'Anel Solar',
            printed_type_line: 'Artefato',
            printed_text: '{T}: Adicione {C}{C}.',
          },
          { id: 'p2', oracle_id: 'o2', name: 'Old Card', printed_name: 'Carta Velha' },
        ],
      });
    const page = await fetchPrintedNamesPage(1, { fetch: fetchMock });
    expect(page.translations).toEqual([
      {
        oracleId: 'o1',
        scryfallId: 'p1',
        releasedAt: '2021-06-18',
        name: 'Anel Solar',
        typeLine: 'Artefato',
        text: '{T}: Adicione {C}{C}.',
        faces: null,
      },
    ]);
  });
});
