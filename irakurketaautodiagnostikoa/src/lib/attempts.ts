import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";

/** Saio baten bertsioko (A/B) galderak eta testuak. */
export async function formForSession(sessionId: string) {
  const s = await db.query.testSessions.findFirst({ where: eq(schema.testSessions.id, sessionId), with: { test: true } });
  if (!s) return null;
  const form = await db.query.testForms.findFirst({
    where: and(eq(schema.testForms.testId, s.testId), eq(schema.testForms.version, s.version)),
    with: {
      passages: { orderBy: (p, { asc }) => [asc(p.order)] },
      questions: { orderBy: (q, { asc }) => [asc(q.order)] },
    },
  });
  if (!form) return null;
  return { session: s, test: s.test, form };
}

/**
 * Saiakera bidalitzat markatzen du:
 * - galdera guztiek erantzun-errenkada bat dute,
 * - aukera anitzekoak automatikoki zuzentzen dira,
 * - hutsik utzitako galdera irekiek 0 jasotzen dute automatikoki,
 * - egoera SUBMITTED edo (irekirik ez badago) GRADED.
 */
export async function finalizeAttempt(attemptId: string) {
  const a = await db.query.attempts.findFirst({ where: eq(schema.attempts.id, attemptId), with: { answers: true } });
  if (!a || a.status !== "IN_PROGRESS") return;
  const f = await formForSession(a.sessionId);
  if (!f) return;
  const byQ = new Map(a.answers.map((x) => [x.questionId, x]));
  await db.transaction(async (tx) => {
    for (const q of f.form.questions) {
      const ans = byQ.get(q.id);
      if (q.type === "SINGLE_CHOICE") {
        const autoScore = ans?.selectedOptionId && ans.selectedOptionId === q.correctOptionId ? 1 : 0;
        if (ans) await tx.update(schema.answers).set({ autoScore }).where(eq(schema.answers.id, ans.id));
        else await tx.insert(schema.answers).values({ attemptId, questionId: q.id, autoScore });
      } else {
        const blank = !ans?.text?.trim();
        if (!ans) await tx.insert(schema.answers).values({ attemptId, questionId: q.id, teacherScore: 0, gradedAt: new Date() });
        else if (blank && ans.teacherScore === null)
          await tx.update(schema.answers).set({ teacherScore: 0, gradedAt: new Date() }).where(eq(schema.answers.id, ans.id));
      }
    }
    await tx.update(schema.attempts).set({ status: "SUBMITTED", submittedAt: new Date() }).where(eq(schema.attempts.id, attemptId));
  });
  await refreshGradedStatus(attemptId);
}

/** Galdera ireki guztiak zuzenduta badaude, saiakera GRADED bihurtzen da. */
export async function refreshGradedStatus(attemptId: string) {
  const rows = await db
    .select({ type: schema.questions.type, teacherScore: schema.answers.teacherScore })
    .from(schema.answers)
    .innerJoin(schema.questions, eq(schema.questions.id, schema.answers.questionId))
    .where(eq(schema.answers.attemptId, attemptId));
  const pending = rows.some((r) => r.type === "OPEN" && r.teacherScore === null);
  const a = await db.query.attempts.findFirst({ where: eq(schema.attempts.id, attemptId) });
  if (!a || a.status === "IN_PROGRESS") return;
  await db
    .update(schema.attempts)
    .set(pending ? { status: "SUBMITTED", gradedAt: null } : { status: "GRADED", gradedAt: a.gradedAt ?? new Date() })
    .where(eq(schema.attempts.id, attemptId));
}
