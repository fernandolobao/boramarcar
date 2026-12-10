// Simulação de temporadas: compara o ranking atual (soma 3/1/0) com propostas.
let seed = 12345;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const PLAYERS = [
  { id: 'Ana (forte, vai a todos)', skill: 1.0, attend: 1 },
  { id: 'Bia (forte, falta 2)', skill: 1.0, attend: 1, misses: 2 },
  { id: 'Caio (médio, joga +2/noite)', skill: 0.5, attend: 1, extra: 2 },
  { id: 'Duda (fraca, colega de casa)', skill: 0.0, attend: 1 },
  { id: 'Edu (médio, farma com Duda)', skill: 0.5, attend: 1, farm: true },
  { id: 'Fê (média)', skill: 0.5, attend: 0.85 },
  { id: 'Gui (média)', skill: 0.4, attend: 0.85 },
  { id: 'Hel (fraca)', skill: 0.1, attend: 0.85 },
  { id: 'Ivo (média)', skill: 0.3, attend: 0.85 },
  { id: 'Juh (forte, falta metade)', skill: 1.0, attend: 0.5 },
];
const MEETUPS = 10,
  GAMES_PER_NIGHT = 3,
  FARM_SESSIONS = 10,
  FARM_GAMES = 5,
  FARM_WIN = 0.8;

function play(table) {
  const w = table.map((p) => Math.exp(1.2 * p.skill));
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  const winner = table[w.findIndex((x) => (r -= x) <= 0)] ?? table.at(-1);
  return { players: table.map((p) => p.id), winner: winner.id, meetup: true };
}

function season() {
  const games = [];
  const attendance = new Map(PLAYERS.map((p) => [p.id, 0]));
  for (let m = 0; m < MEETUPS; m++) {
    const here = PLAYERS.filter((p) => (p.misses ? m >= p.misses : rnd() < p.attend));
    here.forEach((p) => attendance.set(p.id, attendance.get(p.id) + 1));
    for (let g = 0; g < GAMES_PER_NIGHT; g++) {
      const pods = shuffle([...here]);
      for (let i = 0; i + 2 < pods.length; i += 4)
        games.push(play(pods.slice(i, Math.min(i + 4, pods.length))));
    }
    // Caio fica até mais tarde: pods extras com quem sobrar
    const caio = here.find((p) => p.extra);
    if (caio)
      for (let g = 0; g < caio.extra; g++) {
        const others = shuffle(here.filter((p) => p !== caio)).slice(0, 3);
        games.push(play([caio, ...others]));
      }
  }
  // Colegas de casa: "encontros" só dos dois, 1×1, Duda entrega 80%.
  for (let s = 0; s < FARM_SESSIONS; s++)
    for (let g = 0; g < FARM_GAMES; g++)
      games.push({
        players: [PLAYERS[4].id, PLAYERS[3].id],
        winner: rnd() < FARM_WIN ? PLAYERS[4].id : PLAYERS[3].id,
        meetup: 'farm',
      });
  return { games, attendance };
}

// --- sistemas ---
const current = (games) => {
  const pts = new Map();
  for (const g of games)
    for (const p of g.players) pts.set(p, (pts.get(p) ?? 0) + (p === g.winner ? 3 : 0));
  return pts;
};

/** Proposta: desempenho acima do esperado por partida (vitória num pod de n vale 1−1/n; derrota, −1/n),
 *  com peso decrescente para a mesma mesa repetida, e média "encolhida" (K jogos fantasma). */
const proposal =
  ({ K = 8, decay = true, minNights = 0.5, power = 0.5, openOnly = false } = {}) =>
  (games, attendance) => {
    const sum = new Map(),
      weight = new Map(),
      seen = new Map();
    for (const g of games) {
      if (openOnly && g.meetup === 'farm') continue;
      const n = g.players.length;
      const key = [...g.players].sort().join('|');
      const k = (seen.get(key) ?? 0) + 1;
      seen.set(key, k);
      const w = decay ? 1 / k ** power : 1;
      for (const p of g.players) {
        const perf = (p === g.winner ? 1 : 0) - 1 / n;
        sum.set(p, (sum.get(p) ?? 0) + w * perf);
        weight.set(p, (weight.get(p) ?? 0) + w);
      }
    }
    const out = new Map();
    for (const [p, s] of sum) {
      let score = s / (weight.get(p) + K);
      if (attendance.get(p) < minNights * MEETUPS) score -= 10; // fora do pódio: abaixo de todos
      out.set(p, score);
    }
    return out;
  };

/**
 * ELO para mesas de várias pessoas: o vencedor "ganha" de cada um dos outros (pares vencedor ×
 * perdedor; os perdedores não disputam entre si), com o K dividido por n − 1 para um pod de 4 não
 * valer três partidas. Empate: todos contra todos com resultado 0,5. Todos começam com 1500.
 * `decay`: a k-ésima mesa idêntica pesa 1/k; `openOnly`: só encontros com 3+ pessoas;
 * `minNights`: presença mínima para o pódio. A ordem das partidas importa (ELO é sequencial).
 */
const elo =
  ({ K = 32, decay = false, openOnly = false, minNights = 0 } = {}) =>
  (games, attendance) => {
    const r = new Map(PLAYERS.map((p) => [p.id, 1500]));
    const seen = new Map();
    const expected = (a, b) => 1 / (1 + 10 ** ((r.get(b) - r.get(a)) / 400));
    for (const g of games) {
      if (openOnly && g.meetup === 'farm') continue;
      const n = g.players.length;
      const key = [...g.players].sort().join('|');
      const k = (seen.get(key) ?? 0) + 1;
      seen.set(key, k);
      const step = (K / (n - 1)) * (decay ? 1 / k : 1);
      const delta = new Map(g.players.map((p) => [p, 0]));
      const losers = g.players.filter((p) => p !== g.winner);
      for (const l of losers) {
        const e = expected(g.winner, l);
        delta.set(g.winner, delta.get(g.winner) + step * (1 - e));
        delta.set(l, delta.get(l) - step * (1 - e));
      }
      for (const [p, d] of delta) r.set(p, r.get(p) + d);
    }
    const out = new Map();
    for (const [p, v] of r) out.set(p, attendance.get(p) < minNights * MEETUPS ? v - 10_000 : v);
    return out;
  };

const SYSTEMS = {
  'Atual (soma 3/1/0)': current,
  'Média esperada, sem trava': proposal({ decay: false, minNights: 0 }),
  'B: média + mesa repetida 1/√k + 50% encontros': proposal(),
  'C: média + mesa repetida 1/k + 40% encontros': proposal({ power: 1, minNights: 0.4 }),
  'D: C + só encontros com 3+ pessoas': proposal({ power: 1, minNights: 0.4, openOnly: true }),
  'E1: ELO puro (K 32)': elo(),
  'E2: ELO K 16': elo({ K: 16 }),
  'E3: ELO + só encontros 3+ + 40% encontros': elo({ openOnly: true, minNights: 0.4 }),
  'E4: E3 + mesa repetida 1/k': elo({ openOnly: true, minNights: 0.4, decay: true }),
  // Decisão do dono (10/12/2026): sem régua de presença.
  'D0: D sem régua de presença': proposal({ power: 1, minNights: 0, openOnly: true }),
  'E0: ELO + só encontros 3+, sem régua': elo({ openOnly: true }),
  // O farm acontece ao longo da temporada, não todo no fim (no ELO a ordem importa).
  'E1b: ELO puro, farm espalhado': (games, attendance) => elo()(shuffle([...games]), attendance),
};

/** Correlação de Spearman entre a habilidade real e a posição (1 = ordena todo mundo certo). */
const spearman = (order) => {
  const n = order.length;
  const bySkill = [...PLAYERS].sort((a, b) => b.skill - a.skill).map((p) => p.id);
  const rankSkill = new Map(bySkill.map((id, i) => [id, i]));
  const d2 = order.reduce((s, id, i) => s + (i - rankSkill.get(id)) ** 2, 0);
  return 1 - (6 * d2) / (n * (n * n - 1));
};
const fairness = {};

const RUNS = 2000;
const stats = {};
for (const name of Object.keys(SYSTEMS))
  stats[name] = new Map(PLAYERS.map((p) => [p.id, { rank: 0, podium: 0 }]));
for (let r = 0; r < RUNS; r++) {
  const { games, attendance } = season();
  for (const [name, fn] of Object.entries(SYSTEMS)) {
    const scores = fn(games, attendance);
    const order = PLAYERS.map((p) => p.id).sort(
      (a, b) => (scores.get(b) ?? 0) - (scores.get(a) ?? 0),
    );
    // Acerto: só entre quem é "honesto" (sem o farm, que distorce de propósito).
    const honest = order.filter((id) => !id.startsWith('Edu') && !id.startsWith('Duda'));
    const honestPlayers = PLAYERS.filter((p) => honest.includes(p.id));
    const bySkill = [...honestPlayers].sort((a, b) => b.skill - a.skill).map((p) => p.id);
    const n = honest.length;
    const d2 = honest.reduce((acc, id, i) => acc + (i - bySkill.indexOf(id)) ** 2, 0);
    fairness[name] = (fairness[name] ?? 0) + (1 - (6 * d2) / (n * (n * n - 1)));
    order.forEach((id, i) => {
      const s = stats[name].get(id);
      s.rank += i + 1;
      if (i < 3) s.podium++;
    });
  }
}
for (const [name, m] of Object.entries(stats)) {
  console.log(
    `\n## ${name} — acerto da habilidade (Spearman, sem o farm): ${(fairness[name] / RUNS).toFixed(2)}`,
  );
  console.log('jogador | posição média | % no pódio');
  [...m]
    .sort((a, b) => a[1].rank - b[1].rank)
    .forEach(([id, s]) =>
      console.log(
        `${id} | ${(s.rank / RUNS).toFixed(1)} | ${((100 * s.podium) / RUNS).toFixed(0)}%`,
      ),
    );
}
