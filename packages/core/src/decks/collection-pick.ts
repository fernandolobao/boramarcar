/**
 * Ao publicar um rascunho, cada carta que você já tem livre na coleção pode usar uma das cópias
 * dela. Estas regras decidem a ordem da lista de edições e qual começa escolhida.
 */
export interface CollectionPrintOption {
  scryfallId: string | null;
  foil: boolean;
  free: number;
  setCode: string | null;
  collectorNumber: string | null;
}

/**
 * Ordem alfabética da edição: código da coleção, depois o número de colecionador em ordem
 * numérica ("#9" antes de "#10"), a comum antes da foil. Sem edição informada, no fim.
 */
export function compareCollectionPrints(a: CollectionPrintOption, b: CollectionPrintOption) {
  if (!a.setCode !== !b.setCode) return a.setCode ? -1 : 1;
  const bySet = (a.setCode ?? '').localeCompare(b.setCode ?? '', 'en', { sensitivity: 'base' });
  if (bySet) return bySet;
  const byNumber = (a.collectorNumber ?? '').localeCompare(b.collectorNumber ?? '', 'en', {
    numeric: true,
  });
  if (byNumber) return byNumber;
  return Number(a.foil) - Number(b.foil);
}

/**
 * Qual opção começa escolhida: a mesma impressão e o mesmo acabamento da carta no deck; senão a
 * mesma impressão em outro acabamento; senão a edição com mais cópias livres.
 */
export function defaultCollectionPick(
  options: readonly Pick<CollectionPrintOption, 'scryfallId' | 'foil' | 'free'>[],
  deck: { scryfallId: string | null; foil: boolean },
): number {
  if (!options.length) return 0;
  if (deck.scryfallId) {
    const exact = options.findIndex(
      (o) => o.scryfallId === deck.scryfallId && o.foil === deck.foil,
    );
    if (exact >= 0) return exact;
    const sameprint = options.findIndex((o) => o.scryfallId === deck.scryfallId);
    if (sameprint >= 0) return sameprint;
  }
  return options.reduce((best, o, i) => (o.free > options[best]!.free ? i : best), 0);
}
