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

const SYSTEMS = {
  'Atual (soma 3/1/0)': current,
  'Média esperada, sem trava': proposal({ decay: false, minNights: 0 }),
  'B: média + mesa repetida 1/√k + 50% encontros': proposal(),
  'C: média + mesa repetida 1/k + 40% encontros': proposal({ power: 1, minNights: 0.4 }),
  'D: C + só encontros com 3+ pessoas': proposal({ power: 1, minNights: 0.4, openOnly: true }),
};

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
    order.forEach((id, i) => {
      const s = stats[name].get(id);
      s.rank += i + 1;
      if (i < 3) s.podium++;
    });
  }
}
for (const [name, m] of Object.entries(stats)) {
  console.log(`\n## ${name}`);
  console.log('jogador | posição média | % no pódio');
  [...m]
    .sort((a, b) => a[1].rank - b[1].rank)
    .forEach(([id, s]) =>
      console.log(
        `${id} | ${(s.rank / RUNS).toFixed(1)} | ${((100 * s.podium) / RUNS).toFixed(0)}%`,
      ),
    );
}
