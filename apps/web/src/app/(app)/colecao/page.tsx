import { getWantsView, listCollection, listDismissedTips } from '@boramarcar/db';
import { WantsPanel } from '@/components/wants-panel';
import { getTranslations } from 'next-intl/server';
import { CollectionView } from '@/components/collection-view';
import { ManaFlowColors } from '@/components/mana-flow';
import { collectionFlow } from '@boramarcar/tokens/flow';
import { requireUser } from '@/server/current-user';
import { canScanCards } from '@/server/features';
import { TitleWithTip } from '@/components/tip';
import { getDb } from '@/server/db';
import { getUsdBrlRate } from '@/server/exchange-rate';
import { navMetadata } from '@/server/metadata';

export const generateMetadata = navMetadata('collection');

/** Coleção pessoal: as cartas que a pessoa tem (sem proxies), com filtros e valor total. */
export default async function CollectionPage() {
  const user = await requireUser();
  const [entries, rate, dismissed, wants] = await Promise.all([
    listCollection(getDb(), user.id),
    getUsdBrlRate().catch(() => null),
    listDismissedTips(getDb(), { userId: user.id }),
    getWantsView(getDb(), user.id),
  ]);
  const t = await getTranslations('collection');
  return (
    <>
      {/* Fluxo de mana na proporção das cores da coleção (identidade de cor: terrenos básicos contam). */}
      <ManaFlowColors
        stops={collectionFlow(
          entries.map((e) => ({ colors: e.card?.colorIdentity, quantity: e.quantity })),
        )}
      />
      <TitleWithTip id="collection" dismissed={dismissed.includes('collection')}>
        <h1 className="page-title">{t('title')}</h1>
        <p className="muted max-w-3xl">{t('intro')}</p>
      </TitleWithTip>
      <CollectionView
        entries={entries.map((e) => ({ ...e, addedAt: e.addedAt.toISOString() }))}
        brlRate={rate?.rate ?? null}
        rateDate={rate?.date ?? null}
        canScan={await canScanCards(user)}
        // Procuro / Tenho (17.5): ao lado do resumo, antes da lista (que pode ser longa).
        aside={<WantsPanel view={wants} />}
      />
    </>
  );
}
