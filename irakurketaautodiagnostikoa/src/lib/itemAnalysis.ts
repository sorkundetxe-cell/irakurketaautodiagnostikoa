import "server-only";
import { and, eq, inArray, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Dimension } from "./labels";
import { OPEN_MAX } from "./scoring";

/** Gutxieneko erantzun-kopurua abisuak emateko (gutxiagorekin, emaitzak ez dira fidagarriak). */
export const MIN_N = 10;

export type ItemStat = {
  questionId: string;
  order: number;
  type: "SINGLE_CHOICE" | "OPEN";
  dimension: Dimension;
  prompt: string;
  n: number; // kontuan hartutako erantzunak (MC: bidalitako saiakera guztiak; OPEN: zuzendutakoak)
  pending: number; // OPEN: zuzentzeke
  pct: number | null; // asmatze-tasa / batez besteko puntuazioa (0-100)
  discrimination: number | null; // goiko % 27 - beheko % 27 (-100..100)
  options: { id: string; text: string; count: number; correct: boolean }[];
  blank: number;
  openDist: number[]; // 0..maxScore
  maxScore: number;
  flags: string[];
};

export type FormStats = { formId: string; version: string; attempts: number; items: ItemStat[] };
export type TestStats = { testId: string; title: string; language: string; forms: FormStats[] };

/** Proba bakoitzean zenbat saiakera dauden (hautatzailerako). */
export async function testsWithData(filter: { schoolId?: string; startYear?: number }) {
  const rows = await baseQuery(filter, null);
  const map = new Map<string, { testId: string; title: string; n: number }>();
  for (const r of rows) {
    const m = map.get(r.testId) ?? { testId: r.testId, title: r.testTitle, n: 0 };
    m.n++;
    map.set(r.testId, m);
  }
  return [...map.values()].sort((a, b) => a.title.localeCompare(b.title));
}

async function baseQuery(filter: { schoolId?: string; startYear?: number }, testId: string | null) {
  const conds = [ne(schema.attempts.status, "IN_PROGRESS")];
  if (filter.schoolId) conds.push(eq(schema.students.schoolId, filter.schoolId));
  if (filter.startYear) conds.push(eq(schema.schoolYears.startYear, filter.startYear));
  if (testId) conds.push(eq(schema.testSessions.testId, testId));
  return db
    .select({
      attemptId: schema.attempts.id,
      version: schema.testSessions.version,
      testId: schema.testSessions.testId,
      testTitle: schema.tests.title,
    })
    .from(schema.attempts)
    .innerJoin(schema.students, eq(schema.students.id, schema.attempts.studentId))
    .innerJoin(schema.testSessions, eq(schema.testSessions.id, schema.attempts.sessionId))
    .innerJoin(schema.tests, eq(schema.tests.id, schema.testSessions.testId))
    .innerJoin(schema.groups, eq(schema.groups.id, schema.testSessions.groupId))
    .innerJoin(schema.schoolYears, eq(schema.schoolYears.id, schema.groups.schoolYearId))
    .where(and(...conds));
}

export async function analyzeTest(testId: string, filter: { schoolId?: string; startYear?: number }): Promise<TestStats | null> {
  const test = await db.query.tests.findFirst({
    where: eq(schema.tests.id, testId),
    with: { forms: { with: { questions: true } } },
  });
  if (!test) return null;
  const attempts = await baseQuery(filter, testId);
  const attemptIds = attempts.map((a) => a.attemptId);
  const answers = attemptIds.length
    ? await db
        .select({
          attemptId: schema.answers.attemptId,
          questionId: schema.answers.questionId,
          selected: schema.answers.selectedOptionId,
          text: schema.answers.text,
          autoScore: schema.answers.autoScore,
          teacherScore: schema.answers.teacherScore,
        })
        .from(schema.answers)
        .where(inArray(schema.answers.attemptId, attemptIds))
    : [];
  const byAttempt = new Map<string, Map<string, (typeof answers)[number]>>();
  for (const a of answers) {
    const m = byAttempt.get(a.attemptId) ?? new Map();
    m.set(a.questionId, a);
    byAttempt.set(a.attemptId, m);
  }

  const forms: FormStats[] = [];
  for (const form of [...test.forms].sort((a, b) => a.version.localeCompare(b.version))) {
    const formAttempts = attempts.filter((a) => a.version === form.version).map((a) => a.attemptId);
    const qs = [...form.questions].sort((a, b) => a.order - b.order);
    // Saiakera bakoitzeko puntuazioa (0-1) eta galdera bakoitzekoa
    const itemScore = (attemptId: string, q: (typeof qs)[number]): number | null => {
      const a = byAttempt.get(attemptId)?.get(q.id);
      if (q.type === "SINGLE_CHOICE") return a?.autoScore ?? 0;
      if (!a || a.teacherScore === null || a.teacherScore === undefined) return a && !a.text?.trim() ? 0 : null;
      return Math.min(1, a.teacherScore / (q.maxScore || OPEN_MAX));
    };
    const totals = new Map<string, number>();
    for (const at of formAttempts) {
      const vals = qs.map((q) => itemScore(at, q)).filter((v): v is number => v !== null);
      if (vals.length) totals.set(at, vals.reduce((x, y) => x + y, 0) / vals.length);
    }
    const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    const k = Math.floor(ranked.length * 0.27);
    const upper = new Set(ranked.slice(0, k));
    const lower = new Set(ranked.slice(ranked.length - k));

    const items: ItemStat[] = qs.map((q) => {
      const scores: { at: string; s: number }[] = [];
      let pending = 0;
      let blank = 0;
      const optCount = new Map<string, number>();
      const openDist = Array.from({ length: (q.maxScore || OPEN_MAX) + 1 }, () => 0);
      for (const at of formAttempts) {
        const a = byAttempt.get(at)?.get(q.id);
        if (q.type === "SINGLE_CHOICE") {
          if (!a?.selected) blank++;
          else optCount.set(a.selected, (optCount.get(a.selected) ?? 0) + 1);
        } else if (a?.teacherScore !== null && a?.teacherScore !== undefined) {
          openDist[Math.max(0, Math.min(openDist.length - 1, a.teacherScore))]++;
        } else if (a?.text?.trim()) {
          pending++;
        } else {
          blank++;
        }
        const s = itemScore(at, q);
        if (s !== null) scores.push({ at, s });
      }
      const n = scores.length;
      const pct = n ? Math.round((scores.reduce((x, y) => x + y.s, 0) / n) * 100) : null;
      const avg = (set: Set<string>) => {
        const v = scores.filter((x) => set.has(x.at));
        return v.length ? v.reduce((x, y) => x + y.s, 0) / v.length : null;
      };
      const up = avg(upper);
      const lo = avg(lower);
      const discrimination = k >= 3 && up !== null && lo !== null ? Math.round((up - lo) * 100) : null;
      const options = (q.options ?? []).map((o) => ({ id: o.id, text: o.text, count: optCount.get(o.id) ?? 0, correct: o.id === q.correctOptionId }));

      const flags: string[] = [];
      if (n >= MIN_N && pct !== null) {
        if (pct >= 90) flags.push("Oso erraza: ia denek asmatzen dute. Ez du ezer bereizten; zailtasuna igotzea pentsatu.");
        if (pct <= 20) flags.push("Oso zaila: ia inork ez du asmatzen. Begiratu enuntziatua, gakoa eta testuan erantzuna dagoen.");
      }
      if (n >= MIN_N && q.type === "SINGLE_CHOICE") {
        const right = options.find((o) => o.correct);
        const strongerWrong = options.filter((o) => !o.correct && right && o.count > right.count);
        if (strongerWrong.length) flags.push(`Aukera oker bat («${strongerWrong[0].text.slice(0, 40)}») zuzena baino gehiago aukeratu da: egiaztatu gakoa eta anbiguotasuna.`);
        const unused = options.filter((o) => !o.correct && o.count === 0);
        if (unused.length && n >= 20) flags.push(`${unused.length} distraktore ez ditu inork aukeratu: ez dute funtzionatzen.`);
      }
      if (discrimination !== null && discrimination < 10 && n >= 20 && (pct ?? 0) < 90)
        flags.push("Bereizmen txikia: irakurle onek eta ahulek antzera erantzuten dute. Galdera anbiguoa edo testutik kanpoko ezagutzaren araberakoa izan daiteke.");
      if (discrimination !== null && discrimination < 0) flags.push("Bereizmen negatiboa: irakurle ahulek onek baino hobeto erantzuten dute. Berrikusi gakoa.");
      return {
        questionId: q.id,
        order: q.order,
        type: q.type,
        dimension: q.dimension as Dimension,
        prompt: q.prompt,
        n,
        pending,
        pct,
        discrimination,
        options,
        blank,
        openDist,
        maxScore: q.maxScore || OPEN_MAX,
        flags,
      };
    });
    forms.push({ formId: form.id, version: form.version, attempts: formAttempts.length, items });
  }
  return { testId: test.id, title: test.title, language: test.language, forms };
}
