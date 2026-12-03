/**
 * Concordância texto × Tagger: o quanto o Bracket Arcana acerta lendo só o texto das cartas,
 * usando as tags e funções do Scryfall Tagger como gabarito. Para cada sinal (remoção, compra,
 * ramp, proteção…), mostra a precisão (quando o texto diz "sim", acerta?) e a cobertura (dos "sim"
 * do gabarito, quantos o texto pega), e os erros das cartas mais jogadas primeiro.
 *
 *   pnpm --filter @boramarcar/core arcana:concordancia               # 1500 cartas mais jogadas
 *   pnpm --filter @boramarcar/core arcana:concordancia -- 3000
 *   pnpm --filter @boramarcar/core arcana:concordancia -- --sinal remocao   # todos os erros de um sinal
 *
 * Sem o Tagger (fora do ar), o modelo usa só o texto: este é o número que importa quando ele cai.
 * Só leitura em serviços públicos; baixa em lotes e guarda o progresso numa pasta temporária.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchArcanaTags, fetchCardRoles } from '../src/index';
import { cardFeatures, type CardFeatures } from '../src/arcana/features';

type Card = {
  name: string;
  cmc: number;
  typeLine: string;
  oracleText: string;
  power: string | null;
  toughness: string | null;
  keywords: string[];
  producedMana: string[];
  edhrecRank: number | null;
};
type Truth = { tags: string[]; roles: string[] };

const print = (line: string) => process.stdout.write(`${line}\n`);
const count = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 1500);
const dir = join(tmpdir(), 'arcana-agreement');
mkdirSync(dir, { recursive: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const UA = { 'User-Agent': 'ArcanaKin/1.0', Accept: 'application/json' };

// 1. As cartas mais jogadas em Commander (sem terrenos básicos).
const cardsFile = join(dir, `cards-${count}.json`);
if (!existsSync(cardsFile)) {
  const out: Card[] = [];
  let url: string | null =
    'https://api.scryfall.com/cards/search?q=' +
    encodeURIComponent('f:commander game:paper -t:basic') +
    '&unique=cards&order=edhrec';
  while (url && out.length < count) {
    const res = await fetch(url, { headers: UA });
    if (res.status === 429) {
      await sleep(5000);
      continue;
    }
    const body = (await res.json()) as {
      data: {
        name: string;
        cmc: number;
        type_line: string;
        oracle_text?: string;
        power?: string;
        toughness?: string;
        keywords?: string[];
        produced_mana?: string[];
        edhrec_rank?: number;
        card_faces?: { oracle_text?: string; power?: string; toughness?: string }[];
      }[];
      has_more: boolean;
      next_page?: string;
    };
    for (const c of body.data) {
      const faces = c.card_faces ?? [c];
      out.push({
        name: c.name,
        cmc: c.cmc,
        typeLine: c.type_line,
        oracleText: c.oracle_text ?? faces.map((f) => f.oracle_text ?? '').join('\n'),
        power: c.power ?? faces[0]?.power ?? null,
        toughness: c.toughness ?? faces[0]?.toughness ?? null,
        keywords: c.keywords ?? [],
        producedMana: c.produced_mana ?? [],
        edhrecRank: c.edhrec_rank ?? null,
      });
    }
    url = body.has_more ? (body.next_page ?? null) : null;
    await sleep(300);
  }
  writeFileSync(cardsFile, JSON.stringify(out.slice(0, count)));
}
const cards = JSON.parse(readFileSync(cardsFile, 'utf8')) as Card[];

// 2. O gabarito (tags e funções do Tagger), em lotes com novas tentativas.
const truthFile = join(dir, 'truth.json');
const truth: Record<string, Truth> = existsSync(truthFile)
  ? (JSON.parse(readFileSync(truthFile, 'utf8')) as Record<string, Truth>)
  : {};
const pending = cards.map((c) => c.name).filter((n) => !truth[n]);
for (let i = 0; i < pending.length; i += 150) {
  const batch = pending.slice(i, i + 150);
  for (let attempt = 0; ; attempt++) {
    try {
      const tags = await fetchArcanaTags(batch, { fetch, delayMs: 600 });
      const roles = await fetchCardRoles(batch, { fetch, delayMs: 600 });
      for (const n of batch)
        truth[n] = {
          tags: tags.get(n.toLowerCase()) ?? [],
          roles: roles.get(n.toLowerCase()) ?? [],
        };
      writeFileSync(truthFile, JSON.stringify(truth));
      print(`gabarito: ${Object.keys(truth).length}/${cards.length}`);
      break;
    } catch (error) {
      // 429 (limite do Scryfall) ou instabilidade: espera mais a cada tentativa.
      if (attempt >= 7) throw error;
      print(`Tagger falhou (${String(error)}); de novo em ${60 * (attempt + 1)} s`);
      await sleep(60_000 * (attempt + 1));
    }
  }
}

// 3. Cada sinal: o gabarito (tag/função) e o que o texto diz.
// Como a nota usa: aceleração só de mágicas (terreno que dá mana não é ramp).
const nonLand = (c: Card) => !c.typeLine.toLowerCase().split('//')[0]!.includes('land');
// Como a nota: sem a face de terreno de uma carta de duas faces (Fell the Profane // Fell Mire).
const accel = (c: Card) =>
  nonLand(c) &&
  !/\/\/.*\bland\b/i.test(c.typeLine) &&
  /\badd \{|\badd (one|two|three) mana/i.test(c.oracleText);
type Signal = {
  key: string;
  label: string;
  truth: (t: Truth) => boolean;
  text: (f: CardFeatures, c: Card) => boolean;
  /** Só as cartas que contam para este sinal. */
  only?: (c: Card) => boolean;
};
const SIGNALS: Signal[] = [
  {
    key: 'remocao',
    label: 'remoção de criatura',
    truth: (t) => t.tags.includes('creature-removal'),
    // O Tagger marca as varreduras também como remoção de criatura.
    text: (f) => f.answers.includes('creature') || f.answers.includes('wide'),
  },
  {
    key: 'varrer',
    label: 'varrer o campo',
    truth: (t) => t.tags.includes('sweeper'),
    text: (f) => f.answers.includes('wide'),
  },
  {
    key: 'artefato',
    label: 'remoção de artefato',
    truth: (t) => t.tags.includes('artifact-removal'),
    text: (f) => f.answers.includes('artifact'),
  },
  {
    key: 'encantamento',
    label: 'remoção de encantamento',
    truth: (t) => t.tags.includes('enchantment-removal'),
    text: (f) => f.answers.includes('enchantment'),
  },
  {
    key: 'contramagica',
    label: 'contramágica',
    truth: (t) => t.tags.includes('counterspell'),
    text: (f) => f.answers.includes('stack'),
  },
  {
    key: 'cemiterio',
    label: 'ódio ao cemitério',
    truth: (t) => t.tags.includes('graveyard-hate'),
    text: (f) => f.answers.includes('graveyard'),
  },
  // Compra que pesa na nota é a de mágicas (terreno com ciclagem é outra coisa).
  {
    key: 'compra',
    label: 'compra',
    truth: (t) => t.roles.includes('draw'),
    text: (f) => f.draw,
    only: nonLand,
  },
  {
    key: 'ramp',
    label: 'ramp',
    truth: (t) => t.roles.includes('ramp'),
    text: (f, c) => f.ramp || accel(c),
    // Terreno que dá mana não é ramp para a nota (só mágicas, dos dois lados).
    only: nonLand,
  },
  // Busca de terreno é ramp para o modelo (o Tagger também a chama de tutor).
  {
    key: 'tutor',
    label: 'tutor',
    truth: (t) => t.roles.includes('tutor') && !t.roles.includes('ramp'),
    // Fetchlands são terreno (a busca de terreno é ramp no modelo).
    text: (f) => f.tutor,
    only: nonLand,
  },
  {
    key: 'recursao',
    label: 'recursão',
    truth: (t) => t.tags.includes('recursion'),
    text: (f) => f.recursion,
  },
  {
    key: 'protecao',
    label: 'proteção',
    truth: (t) => t.tags.includes('protects-creature') || t.tags.includes('protects-permanent'),
    // Contramágica protege o motor no modelo, de propósito; o Tagger não a chama de proteção.
    text: (f, c) => f.protectsEngine && !/\bcounter target\b/i.test(c.oracleText),
  },
  {
    key: 'vida',
    label: 'ganho de vida',
    truth: (t) => t.tags.includes('lifegain'),
    text: (f) => f.lifeDefense.includes('lifegain'),
  },
  {
    key: 'dano',
    label: 'dano direto (burn)',
    truth: (t) => t.tags.includes('burn'),
    // Dreno é outro sinal no modelo; o "burn" do Tagger também inclui dano a criaturas, que o
    // modelo conta como remoção (de uma ou de todas).
    text: (f, c) =>
      f.damage.includes('direct') ||
      ((f.answers.includes('creature') || f.answers.includes('wide')) &&
        /damage/i.test(c.oracleText)),
  },
  {
    key: 'evasao',
    label: 'evasão',
    truth: (t) => t.tags.includes('evasion'),
    // Atropelar sozinho é evasão para o modelo (o dano passa), não para o Tagger.
    text: (f, c) =>
      (f.evasive || f.grantsEvasion || f.tapsBlockers) &&
      !(
        /trample/i.test(c.oracleText) &&
        !/flying|menace|can't be blocked|can't block|shadow|fear|intimidate|horsemanship|skulk|walk\b/i.test(
          c.oracleText,
        )
      ),
  },
  {
    key: 'anthem',
    label: 'anthem',
    truth: (t) => t.tags.includes('anthem'),
    text: (f) => f.anthem,
  },
  {
    key: 'sacrificio',
    label: 'saída de sacrifício',
    truth: (t) => t.tags.includes('sacrifice-outlet'),
    // O Tagger também chama de saída o sacrifício como custo de mágica (Deadly Dispute).
    text: (f) => f.sacOutlet || f.sacCost !== null,
  },
];

const only = process.argv.includes('--sinal')
  ? process.argv[process.argv.indexOf('--sinal') + 1]
  : null;
const rank = (c: Card) => c.edhrecRank ?? 1e9;
print(`\ncartas: ${cards.length} (as mais jogadas em Commander)`);
print(
  'sinal | gabarito | acertos | falsos + | perdidos | precisão | cobertura | cobertura top 300',
);
for (const s of SIGNALS) {
  if (only && s.key !== only) continue;
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let topTruth = 0;
  let topHit = 0;
  const misses: Card[] = [];
  const wrong: Card[] = [];
  for (const c of cards) {
    const t = truth[c.name];
    if (!t || (s.only && !s.only(c))) continue;
    const f = cardFeatures({ ...c, arcanaTags: null, roles: null });
    const yes = s.truth(t);
    const said = s.text(f, c);
    if (yes && said) tp++;
    if (!yes && said) {
      fp++;
      wrong.push(c);
    }
    if (yes && !said) {
      fn++;
      misses.push(c);
    }
    if (yes && rank(c) <= 300) {
      topTruth++;
      if (said) topHit++;
    }
  }
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : '-');
  print(
    `${s.label} | ${tp + fn} | ${tp} | ${fp} | ${fn} | ${pct(tp, tp + fp)} | ${pct(tp, tp + fn)} | ${pct(topHit, topTruth)}`,
  );
  const show = only ? 60 : 6;
  const byRank = (a: Card, b: Card) => rank(a) - rank(b);
  print(
    `   perdidos: ${misses
      .sort(byRank)
      .slice(0, show)
      .map((c) => c.name)
      .join('; ')}`,
  );
  print(
    `   falsos +: ${wrong
      .sort(byRank)
      .slice(0, show)
      .map((c) => c.name)
      .join('; ')}`,
  );
}
