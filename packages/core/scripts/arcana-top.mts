/**
 * Bracket Arcana nos decks mais jogados: baixa o deck médio (EDHREC) dos N comandantes mais
 * jogados do ano, os combos (Commander Spellbook), as cartas (Scryfall), as tags (Tagger) e as
 * funções, e imprime as seis notas e o motor de cada um. Serve para conferir, depois de mexer nos
 * classificadores ou nos pesos, se os decks reais (bracket ~3) caem onde deveriam e se o motor
 * escolhido é o plano do deck (ver docs/arcana/metodo.md).
 *
 *   pnpm --filter @boramarcar/core arcana:top            # 30 decks, baixa de novo
 *   pnpm --filter @boramarcar/core arcana:top -- 50      # 50 decks
 *   pnpm --filter @boramarcar/core arcana:top -- --cache # usa o que já baixou
 *
 * Só leitura em serviços públicos (sem dados pessoais); respeita os limites de pedidos. As listas
 * ficam numa pasta temporária, fora do repositório.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  fetchArcanaTags,
  fetchCardRoles,
  fetchScryfallCollection,
  fetchSpellbookSignals,
} from '../src/index';
import { scoreArcana } from '../src/arcana/score';

const print = (line: string) => process.stdout.write(`${line}\n`);
const count = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 30);
const dir = join(tmpdir(), 'arcana-top');
mkdirSync(dir, { recursive: true });
const UA = { 'User-Agent': 'ArcanaKin/1.0', Accept: 'application/json' };
const politeFetch: typeof fetch = async (input, init) => {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(input, init);
    if (res.status !== 429 || attempt >= 6) return res;
    await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
  }
};

type Deck = {
  label: string;
  themes: string[];
  commanders: string[];
  main: { name: string; quantity: number }[];
  combos: Awaited<ReturnType<typeof fetchSpellbookSignals>>['combos'];
};

if (!process.argv.includes('--cache') || !existsSync(join(dir, 'cards.json'))) {
  const year = await (
    await fetch('https://json.edhrec.com/pages/commanders/year.json', { headers: UA })
  ).json();
  const views = (
    year.container.json_dict.cardlists as { cardviews: { name: string; sanitized: string }[] }[]
  )
    .flatMap((c) => c.cardviews)
    .slice(0, count);
  const decks: Deck[] = [];
  for (const v of views) {
    const res = await fetch(`https://json.edhrec.com/pages/average-decks/${v.sanitized}.json`, {
      headers: UA,
    });
    if (!res.ok) continue;
    const d = await res.json();
    const commanders: string[] = d.deck.commander;
    const main = new Map<string, number>();
    for (const list of Object.values(d.deck.cards) as [string, number][][])
      for (const [name, q] of list)
        if (!commanders.includes(name)) main.set(name, (main.get(name) ?? 0) + q);
    const list = { commanders, main: [...main].map(([name, quantity]) => ({ name, quantity })) };
    const signals = await fetchSpellbookSignals(list, fetch);
    const themes = ((d.tag_counts ?? []) as { value: string }[]).slice(0, 4).map((t) => t.value);
    decks.push({ label: v.name, themes, ...list, combos: signals.combos });
    print(`baixado: ${v.name}`);
    await new Promise((r) => setTimeout(r, 1000));
  }
  writeFileSync(join(dir, 'decks.json'), JSON.stringify(decks));
  const names = [
    ...new Set(decks.flatMap((d) => [...d.commanders, ...d.main.map((c) => c.name)])),
  ].map((n) => n.split(' // ')[0]!);
  let got: Awaited<ReturnType<typeof fetchScryfallCollection>> | null = null;
  for (let attempt = 0; !got; attempt++) {
    try {
      got = await fetchScryfallCollection(
        names.map((name) => ({ name })),
        { fetch: politeFetch, delayMs: 500 },
      );
    } catch (error) {
      if (attempt >= 4) throw error;
      await new Promise((r) => setTimeout(r, 10_000));
    }
  }
  // Tags e funções refinam a leitura das cartas; se o serviço falhar, segue sem elas (avisa).
  // Sem o serviço, `null` (não sabemos) e não `[]` (o Tagger disse que não há tags): com `null`,
  // os padrões de texto entram no lugar, como no app.
  const optional = async <T,>(label: string, task: () => Promise<Map<string, T>>) =>
    task().catch((error: unknown) => {
      print(`aviso: ${label} indisponível (${String(error)}); seguindo pelo texto`);
      return null;
    });
  const tags = await optional('Tagger', () =>
    fetchArcanaTags(names, { fetch: politeFetch, delayMs: 600 }),
  );
  const roles = await optional('funções', () =>
    fetchCardRoles(names, { fetch: politeFetch, delayMs: 600 }),
  );
  const key = (n: string) => n.toLowerCase();
  const front = (n: string) => n.split(' // ')[0]!.toLowerCase();
  const cards = got.cards.map((c) => ({
    ...c,
    roles: roles ? (roles.get(key(c.name)) ?? roles.get(front(c.name)) ?? []) : null,
    arcanaTags: tags ? (tags.get(key(c.name)) ?? tags.get(front(c.name)) ?? []) : null,
  }));
  writeFileSync(join(dir, 'cards.json'), JSON.stringify(cards));
}

const decks = JSON.parse(readFileSync(join(dir, 'decks.json'), 'utf8')) as Deck[];
const byName = new Map<string, Parameters<typeof scoreArcana>[0]['commanders'][number]>();
for (const c of JSON.parse(readFileSync(join(dir, 'cards.json'), 'utf8'))) {
  byName.set(c.name, c);
  byName.set(c.name.split(' // ')[0], c);
}
print('\ncomandante | Vel For Int Pro Res Con | motor (turno) | vitória | temas');
for (const d of decks) {
  const commanders = d.commanders.map((n) => byName.get(n)).filter((c) => c !== undefined);
  const library = d.main.flatMap((e) => {
    const c = byName.get(e.name);
    return c ? Array<typeof c>(e.quantity).fill(c) : [];
  });
  const colorIdentity = [...new Set(commanders.flatMap((c) => c.colorIdentity ?? []))];
  const r = scoreArcana({ commanders, library, combos: d.combos, colorIdentity }, { games: 1000 });
  const notes = r.axes.map((a) => String(a.score).padStart(2)).join('  ');
  print(
    `${d.label} | ${notes} | ${r.engine.source} (${r.simulation.engineTurn ?? '-'}) | ${r.simulation.goldTurn ?? '-'} | ${d.themes.join(', ')}`,
  );
}
