import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Dimension } from "./labels";
import { dimensionScores, overallScore } from "./scoring";
import { yearLabel } from "./schoolYear";
import { groupName } from "./labels";

export type Scores = Partial<Record<Dimension, number>>;

/** Saiakera bakoitzaren dimentsio-emaitzak. */
export async function scoresForAttempts(attemptIds: string[]): Promise<Map<string, Scores>> {
  const out = new Map<string, Scores>();
  if (!attemptIds.length) return out;
  const rows = await db
    .select({
      attemptId: schema.answers.attemptId,
      dimension: schema.questions.dimension,
      type: schema.questions.type,
      maxScore: schema.questions.maxScore,
      autoScore: schema.answers.autoScore,
      teacherScore: schema.answers.teacherScore,
    })
    .from(schema.answers)
    .innerJoin(schema.questions, eq(schema.questions.id, schema.answers.questionId))
    .where(inArray(schema.answers.attemptId, attemptIds));
  const byAttempt = new Map<string, typeof rows>();
  for (const r of rows) {
    const list = byAttempt.get(r.attemptId) ?? [];
    list.push(r);
    byAttempt.set(r.attemptId, list);
  }
  for (const id of attemptIds) out.set(id, dimensionScores(byAttempt.get(id) ?? []));
  return out;
}

export type HistoryRow = {
  attemptId: string;
  startYear: number;
  yearLabel: string;
  groupName: string;
  testTitle: string;
  skill: string;
  language: string;
  phase: "INITIAL" | "POST";
  version: "A" | "B";
  status: "IN_PROGRESS" | "SUBMITTED" | "GRADED";
  date: Date;
  scores: Scores;
  overall: number | null;
};

/** Ikasle baten ibilbide osoa (ikasturte guztiak), zaharrenetik berrienera. */
export async function studentHistory(studentId: string, onlyGraded = false): Promise<HistoryRow[]> {
  const rows = await db
    .select({
      attemptId: schema.attempts.id,
      status: schema.attempts.status,
      startedAt: schema.attempts.startedAt,
      submittedAt: schema.attempts.submittedAt,
      phase: schema.testSessions.phase,
      version: schema.testSessions.version,
      testTitle: schema.tests.title,
      skill: schema.tests.skill,
      language: schema.tests.language,
      startYear: schema.schoolYears.startYear,
      stage: schema.groups.stage,
      grade: schema.groups.grade,
      letter: schema.groups.letter,
    })
    .from(schema.attempts)
    .innerJoin(schema.testSessions, eq(schema.testSessions.id, schema.attempts.sessionId))
    .innerJoin(schema.tests, eq(schema.tests.id, schema.testSessions.testId))
    .innerJoin(schema.enrollments, eq(schema.enrollments.id, schema.attempts.enrollmentId))
    .innerJoin(schema.groups, eq(schema.groups.id, schema.enrollments.groupId))
    .innerJoin(schema.schoolYears, eq(schema.schoolYears.id, schema.enrollments.schoolYearId))
    .where(eq(schema.attempts.studentId, studentId));
  const filtered = onlyGraded ? rows.filter((r) => r.status === "GRADED") : rows;
  const scores = await scoresForAttempts(filtered.map((r) => r.attemptId));
  return filtered
    .map((r) => {
      const s = scores.get(r.attemptId) ?? {};
      return {
        attemptId: r.attemptId,
        startYear: r.startYear,
        yearLabel: yearLabel(r.startYear),
        groupName: groupName(r),
        testTitle: r.testTitle + (r.skill === "ENTZUMENA" ? " (entzumena)" : ""),
        skill: r.skill,
        language: r.language,
        phase: r.phase,
        version: r.version,
        status: r.status,
        date: r.submittedAt ?? r.startedAt,
        scores: s,
        overall: overallScore(s),
      };
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

export type GroupStudentRow = {
  studentId: string;
  code: string;
  label: string | null;
  active: boolean;
  initial: Scores;
  post: Scores;
  initialOverall: number | null;
  postOverall: number | null;
};

export type TestKind = { skill: string; language: string };
export const kindKey = (k: TestKind) => `${k.skill}-${k.language}`;
export function parseKind(v: string | undefined): TestKind | undefined {
  const m = v?.match(/^(IRAKURMENA|ENTZUMENA)-([a-z]{2})$/);
  return m ? { skill: m[1], language: m[2] } : undefined;
}

/** Taldean zuzendutako proba-motak (irakurmena/entzumena × hizkuntza), irakurmena lehenik. */
export async function groupTestKinds(groupId: string): Promise<TestKind[]> {
  const rows = await db
    .selectDistinct({ skill: schema.tests.skill, language: schema.tests.language })
    .from(schema.attempts)
    .innerJoin(schema.testSessions, eq(schema.testSessions.id, schema.attempts.sessionId))
    .innerJoin(schema.tests, eq(schema.tests.id, schema.testSessions.testId))
    .where(and(eq(schema.testSessions.groupId, groupId), eq(schema.attempts.status, "GRADED")));
  const lang = ["eu", "es", "en"];
  return rows.sort((a, b) => a.skill.localeCompare(b.skill) * -1 || lang.indexOf(a.language) - lang.indexOf(b.language));
}

/** Talde baten ikasleak, azken hasierako eta ondorengo emaitzekin (zuzendutakoak bakarrik).
 *  kind emanez gero, proba-mota horretakoak bakarrik (adib. euskarazko irakurmena). */
export async function groupSummary(groupId: string, kind?: TestKind): Promise<GroupStudentRow[]> {
  const enr = await db
    .select({
      studentId: schema.students.id,
      code: schema.students.code,
      label: schema.students.label,
      active: schema.students.active,
      enrollmentId: schema.enrollments.id,
    })
    .from(schema.enrollments)
    .innerJoin(schema.students, eq(schema.students.id, schema.enrollments.studentId))
    .where(and(eq(schema.enrollments.groupId, groupId), isNull(schema.students.deletedAt)));
  const enrIds = enr.map((e) => e.enrollmentId);
  const att = enrIds.length
    ? await db
        .select({
          id: schema.attempts.id,
          enrollmentId: schema.attempts.enrollmentId,
          phase: schema.testSessions.phase,
          submittedAt: schema.attempts.submittedAt,
        })
        .from(schema.attempts)
        .innerJoin(schema.testSessions, eq(schema.testSessions.id, schema.attempts.sessionId))
        .innerJoin(schema.tests, eq(schema.tests.id, schema.testSessions.testId))
        .where(
          and(
            inArray(schema.attempts.enrollmentId, enrIds),
            eq(schema.attempts.status, "GRADED"),
            ...(kind ? [eq(schema.tests.skill, kind.skill), eq(schema.tests.language, kind.language)] : []),
          ),
        )
    : [];
  const scores = await scoresForAttempts(att.map((a) => a.id));
  const latest = (enrollmentId: string, phase: "INITIAL" | "POST") =>
    att
      .filter((a) => a.enrollmentId === enrollmentId && a.phase === phase)
      .sort((a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0))[0];
  return enr
    .map((e) => {
      const i = latest(e.enrollmentId, "INITIAL");
      const p = latest(e.enrollmentId, "POST");
      const initial = i ? scores.get(i.id) ?? {} : {};
      const post = p ? scores.get(p.id) ?? {} : {};
      return {
        studentId: e.studentId,
        code: e.code,
        label: e.label,
        active: e.active,
        initial,
        post,
        initialOverall: overallScore(initial),
        postOverall: overallScore(post),
      };
    })
    .sort(byStudent);
}

/** Etiketaren arabera ordenatu (badago), bestela kodearen arabera. */
export function byStudent(a: { code: string; label?: string | null }, b: { code: string; label?: string | null }) {
  return (a.label ?? "\uffff").localeCompare(b.label ?? "\uffff", "eu") || a.code.localeCompare(b.code);
}

export function averageScores(list: Scores[]): Scores {
  const acc: Partial<Record<Dimension, number[]>> = {};
  for (const s of list) for (const [d, v] of Object.entries(s)) if (typeof v === "number") (acc[d as Dimension] ??= []).push(v);
  const out: Scores = {};
  for (const [d, arr] of Object.entries(acc)) if (arr?.length) out[d as Dimension] = Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
  return out;
}
