/**
 * Regras da carta no modo mesa (17.10): o texto da carta lido habilidade por habilidade, com a
 * condição separada do efeito (o mesmo corte dos classificadores do Bracket Arcana). Funciona no
 * texto impresso em português e no Oracle em inglês; não traduz nada (o texto é o da carta).
 */
export type AbilityKind = 'triggered' | 'activated' | 'static';

export interface AbilityPart {
  kind: AbilityKind;
  /** Gatilho ("Sempre que uma criatura entrar") — só nas desencadeadas. */
  condition?: string;
  /** Custo ("{T}, Sacrifique esta criatura") — só nas ativadas. */
  cost?: string;
  /** O que acontece (ou a habilidade inteira, nas estáticas). */
  effect: string;
}

/** Começo de gatilho: "Quando", "Sempre que", "No início…", "When", "Whenever", "At the beginning…". */
const TRIGGER =
  /^(quando|sempre que|no (início|inicio|começo|final|fim) d[eoa]|ao final d[eoa]|when|whenever|at the (beginning|end) of)\b/i;

/** Tira o lembrete entre parênteses ("(Esta criatura pode…)"), que não é regra nova. */
const withoutReminder = (line: string) =>
  line
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

/** Divide no primeiro separador fora de chaves (o ":" de "{T}:" não conta dentro de "{2/W}"). */
function splitAt(line: string, sep: string): [string, string] | null {
  let depth = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    else if (ch === sep && depth === 0) {
      const a = line.slice(0, i).trim();
      const b = line.slice(i + 1).trim();
      return a && b ? [a, b] : null;
    }
  }
  return null;
}

/** Uma habilidade (uma linha do texto da carta). */
export function abilityPart(line: string): AbilityPart | null {
  const text = withoutReminder(line);
  if (!text) return null;
  if (TRIGGER.test(text)) {
    const parts = splitAt(text, ',');
    return parts
      ? { kind: 'triggered', condition: parts[0], effect: parts[1] }
      : { kind: 'static', effect: text };
  }
  // Ativada: "custo: efeito", com o custo curto e sem ponto final (não confunde com "Modo: …").
  const parts = splitAt(text, ':');
  if (parts && parts[0].length <= 80 && !parts[0].includes('.') && !/^[•—-]/.test(parts[0])) {
    return { kind: 'activated', cost: parts[0], effect: parts[1] };
  }
  return { kind: 'static', effect: text };
}

/** O texto inteiro da carta, habilidade por habilidade (linhas vazias e só lembrete saem). */
export function abilityParts(text: string | null | undefined): AbilityPart[] {
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map(abilityPart)
    .filter((p): p is AbilityPart => p !== null);
}
