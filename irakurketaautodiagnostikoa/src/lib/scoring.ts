import type { Dimension } from "./labels";

export type ScoredAnswer = {
  dimension: Dimension;
  type: "SINGLE_CHOICE" | "OPEN";
  autoScore: number | null;
  teacherScore: number | null;
  maxScore?: number | null; // galdera irekien puntuazio maximoa (lehenetsia 3)
};

export const OPEN_MAX = 3;

/**
 * Dimentsio bakoitzeko ehunekoa (0-100). Aukera anitzekoak 0/1, irekiak 0-maxScore → 0-1.
 * Zuzendu gabeko galdera irekiak ez dira kontatzen (emaitza partziala).
 * Ortografia EZ da kontuan hartzen (writingNote bereizita dago).
 */
export function dimensionScores(items: ScoredAnswer[]): Partial<Record<Dimension, number>> {
  const acc: Partial<Record<Dimension, { got: number; max: number }>> = {};
  for (const it of items) {
    let got: number | null = null;
    if (it.type === "SINGLE_CHOICE") got = it.autoScore ?? 0;
    else if (it.teacherScore !== null) got = Math.min(1, it.teacherScore / (it.maxScore || OPEN_MAX));
    if (got === null) continue;
    const a = (acc[it.dimension] ??= { got: 0, max: 0 });
    a.got += got;
    a.max += 1;
  }
  const out: Partial<Record<Dimension, number>> = {};
  for (const [d, v] of Object.entries(acc)) if (v && v.max > 0) out[d as Dimension] = Math.round((v.got / v.max) * 100);
  return out;
}

export function overallScore(scores: Partial<Record<Dimension, number>>): number | null {
  const vals = Object.values(scores).filter((v): v is number => typeof v === "number");
  if (!vals.length) return null;
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

/** Errendimendu-mailak: mailen artean alderatzeko eskala komuna. */
export const LEVELS = [
  { min: 80, key: "BIKAINA", label: "Bikaina", color: "bg-emerald-100 text-emerald-800" },
  { min: 60, key: "LORTUA", label: "Lortua", color: "bg-sky-100 text-sky-800" },
  { min: 40, key: "GARATZEN", label: "Garatzen", color: "bg-amber-100 text-amber-800" },
  { min: 0, key: "HASIERAKOA", label: "Hasierakoa", color: "bg-rose-100 text-rose-800" },
] as const;

export function levelFor(score: number | null | undefined) {
  if (score === null || score === undefined) return null;
  return LEVELS.find((l) => score >= l.min)!;
}

/** Errefortzua behar duen atalasea (ehunekoa). */
export const SUPPORT_THRESHOLD = 50;
