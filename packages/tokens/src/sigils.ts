import { MANA_TONES } from './flow';
import { palette } from './index';

/**
 * Gravuras arcanas: desenhos de linha fina (como as gravuras e os diagramas de um grimório) para
 * os estados vazios, no site (SVG) e no app (react-native-svg), com a mesma geometria. Cada
 * gravura é uma lista de círculos e linhas num quadrado de 120 × 120, com o comprimento de cada
 * traço (`length`), para o traço "se desenhar" ao aparecer.
 *
 * Tons: `line` (a cor do texto secundário), `faint` (a mesma, mais clara), `accent` (o dourado da
 * marca) ou uma cor de mana (`W`, `U`, `B`, `R`, `G`).
 */

export type SigilTone = 'line' | 'faint' | 'accent' | 'W' | 'U' | 'B' | 'R' | 'G';

export type SigilShape =
  | { kind: 'circle'; cx: number; cy: number; r: number; tone: SigilTone; length: number }
  | { kind: 'line'; points: [number, number][]; closed: boolean; tone: SigilTone; length: number };

export const SIGIL_NAMES = [
  'mana',
  'deck',
  'event',
  'ranking',
  'tournament',
  'collection',
] as const;
export type SigilName = (typeof SIGIL_NAMES)[number];

/** Lado do quadrado das gravuras (viewBox `0 0 120 120`). */
export const SIGIL_SIZE = 120;

/** Cor de cada tom de mana nas gravuras (um tom médio de cada cor, que aparece nos dois temas). */
export const SIGIL_MANA: Record<'W' | 'U' | 'B' | 'R' | 'G', string> = {
  W: MANA_TONES.W[0]!,
  U: MANA_TONES.U[1]!,
  B: MANA_TONES.B[1]!,
  R: MANA_TONES.R[1]!,
  G: MANA_TONES.G[1]!,
};

/** Cor do tom `accent`. */
export const SIGIL_ACCENT = palette.dourado;

const C = SIGIL_SIZE / 2;
const round = (n: number) => Math.round(n * 100) / 100;

/** Ponto a `r` do centro, no ângulo `deg` (0 no alto, sentido horário). */
function polar(r: number, deg: number, cx = C, cy = C): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [round(cx + r * Math.sin(a)), round(cy - r * Math.cos(a))];
}

function circle(cx: number, cy: number, r: number, tone: SigilTone = 'line'): SigilShape {
  return { kind: 'circle', cx, cy, r, tone, length: round(2 * Math.PI * r) };
}

function line(points: [number, number][], closed = false, tone: SigilTone = 'line'): SigilShape {
  const all = closed ? [...points, points[0]!] : points;
  let length = 0;
  for (let i = 1; i < all.length; i++) {
    length += Math.hypot(all[i]![0] - all[i - 1]![0], all[i]![1] - all[i - 1]![1]);
  }
  return { kind: 'line', points, closed, tone, length: round(length) };
}

/** Carta de cantos chanfrados (como a moldura de uma carta), girada `deg` em volta do centro. */
function card(
  cx: number,
  cy: number,
  w: number,
  h: number,
  cut: number,
  deg: number,
  tone: SigilTone = 'line',
) {
  const [hw, hh] = [w / 2, h / 2];
  const corners: [number, number][] = [
    [-hw + cut, -hh],
    [hw - cut, -hh],
    [hw, -hh + cut],
    [hw, hh - cut],
    [hw - cut, hh],
    [-hw + cut, hh],
    [-hw, hh - cut],
    [-hw, -hh + cut],
  ];
  const a = (deg * Math.PI) / 180;
  const points = corners.map(
    ([x, y]) =>
      [
        round(cx + x * Math.cos(a) - y * Math.sin(a)),
        round(cy + x * Math.sin(a) + y * Math.cos(a)),
      ] as [number, number],
  );
  return line(points, true, tone);
}

/** Estrela de cinco pontas (contorno), centrada em (cx, cy). */
function star(cx: number, cy: number, outer: number, inner: number, tone: SigilTone = 'accent') {
  const points = Array.from({ length: 10 }, (_, i) => polar(i % 2 ? inner : outer, i * 36, cx, cy));
  return line(points, true, tone);
}

/** Arco de círculo (aproximado por segmentos), de `from` a `to` graus. */
function arc(
  cx: number,
  cy: number,
  r: number,
  from: number,
  to: number,
  tone: SigilTone = 'faint',
) {
  const steps = Math.max(4, Math.round(Math.abs(to - from) / 10));
  const points = Array.from({ length: steps + 1 }, (_, i) =>
    polar(r, from + ((to - from) * i) / steps, cx, cy),
  );
  return line(points, false, tone);
}

const COLORS = ['W', 'U', 'B', 'R', 'G'] as const;

const ring = () => [circle(C, C, 54, 'faint')];

export const SIGILS: Record<SigilName, SigilShape[]> = {
  // O círculo das cinco cores: o pentagrama liga as cores aliadas e inimigas, como na roda de cores.
  mana: [
    ...ring(),
    circle(C, C, 47, 'faint'),
    line(
      [0, 2, 4, 1, 3].map((i) => polar(31, i * 72)),
      true,
    ),
    ...COLORS.map((c, i) => {
      const [x, y] = polar(31, i * 72);
      return circle(x, y, 9, c);
    }),
    ...COLORS.map((_, i) => line([polar(47, 36 + i * 72), polar(54, 36 + i * 72)], false, 'faint')),
    circle(C, C, 4, 'accent'),
  ],
  // Duas cartas em leque, a da frente com a moldura e um emblema.
  deck: [
    ...ring(),
    card(51, 62, 44, 62, 6, -12),
    card(67, 58, 44, 62, 6, 8),
    card(67, 58, 34, 50, 4, 8, 'faint'),
    circle(65.5, 49, 8, 'accent'),
  ],
  // A mesa: quatro lugares em volta, ligados ao centro.
  event: [
    ...ring(),
    circle(C, C, 20, 'line'),
    circle(C, C, 6, 'accent'),
    ...[45, 135, 225, 315].map((deg, i) => {
      const [x, y] = polar(38, deg);
      return circle(x, y, 8, COLORS[[1, 3, 4, 0][i]!]!);
    }),
    ...[45, 135, 225, 315].map((deg) => line([polar(20, deg), polar(30, deg)], false, 'faint')),
  ],
  // O pódio com a estrela e os louros.
  ranking: [
    ...ring(),
    line([
      [48, 92],
      [48, 60],
      [72, 60],
      [72, 92],
    ]),
    line([
      [26, 92],
      [26, 72],
      [48, 72],
    ]),
    line([
      [72, 78],
      [94, 78],
      [94, 92],
    ]),
    line([
      [20, 92],
      [100, 92],
    ]),
    star(C, 40, 10, 4),
    arc(C, 42, 20, 205, 300),
    arc(C, 42, 20, 60, 155),
  ],
  // A chave do torneio, convergindo para a estrela.
  tournament: [
    ...ring(),
    ...[32, 48, 72, 88].map((y) =>
      line([
        [18, y],
        [36, y],
      ]),
    ),
    line([
      [36, 32],
      [36, 48],
    ]),
    line([
      [36, 72],
      [36, 88],
    ]),
    line([
      [36, 40],
      [54, 40],
      [54, 80],
      [36, 80],
    ]),
    line([
      [54, 60],
      [72, 60],
    ]),
    star(84, 60, 11, 4.5),
  ],
  // Cartas empilhadas.
  collection: [
    ...ring(),
    card(48, 68, 38, 54, 5, 0, 'faint'),
    card(60, 61, 38, 54, 5, 0),
    card(72, 54, 38, 54, 5, 0),
    card(72, 54, 28, 42, 3.5, 0, 'faint'),
    circle(72, 46, 6, 'accent'),
  ],
};

/** Duração de cada traço e o intervalo entre um e o próximo, ao desenhar (ms; site e app). */
export const SIGIL_DRAW = { duration: 900, stagger: 70 } as const;
