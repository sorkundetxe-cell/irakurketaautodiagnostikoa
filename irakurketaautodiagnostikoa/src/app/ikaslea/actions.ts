"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { finalizeAttempt } from "@/lib/attempts";
import { audit, currentEnrollment, destroySession, requireStudent } from "@/lib/auth";

/** Ikasleak saio honetan parte har dezakeen egiaztatzen du (bere uneko taldea, saioa irekita). */
async function sessionForStudent(sessionId: string) {
  const st = await requireStudent();
  const enr = await currentEnrollment(st.id);
  const s = await db.query.testSessions.findFirst({ where: eq(schema.testSessions.id, sessionId) });
  if (!enr || !s || s.groupId !== enr.groupId) return null;
  return { st, enr, s };
}

export async function startAttempt(form: FormData) {
  const sessionId = String(form.get("sessionId"));
  const ctx = await sessionForStudent(sessionId);
  if (!ctx || ctx.s.closedAt) redirect("/ikaslea");
  await db
    .insert(schema.attempts)
    .values({ sessionId, studentId: ctx.st.id, enrollmentId: ctx.enr.id })
    .onConflictDoNothing();
  redirect(`/ikaslea/proba/${sessionId}`);
}

const answerSchema = z.object({
  sessionId: z.string(),
  questionId: z.string(),
  selectedOptionId: z.string().max(50).optional(),
  text: z.string().max(5000).optional(),
});

/** Erantzun bat gordetzen du (autosave). */
export async function saveAnswer(input: z.infer<typeof answerSchema>): Promise<{ ok: boolean; error?: string }> {
  const p = answerSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Datu okerrak." };
  const ctx = await sessionForStudent(p.data.sessionId);
  if (!ctx) return { ok: false, error: "Saioa ez dago erabilgarri." };
  if (ctx.s.closedAt) return { ok: false, error: "Irakasleak saioa itxi du." };
  const a = await db.query.attempts.findFirst({
    where: and(eq(schema.attempts.sessionId, ctx.s.id), eq(schema.attempts.studentId, ctx.st.id)),
  });
  if (!a || a.status !== "IN_PROGRESS") return { ok: false, error: "Proba bidalita dago jada." };
  // Galdera saio honen bertsiokoa dela egiaztatu
  const q = await db.query.questions.findFirst({ where: eq(schema.questions.id, p.data.questionId), with: { form: true } });
  if (!q || q.form.testId !== ctx.s.testId || q.form.version !== ctx.s.version) return { ok: false, error: "Galdera okerra." };
  if (q.type === "SINGLE_CHOICE" && p.data.selectedOptionId && !(q.options ?? []).some((o) => o.id === p.data.selectedOptionId))
    return { ok: false, error: "Aukera okerra." };

  const values = q.type === "SINGLE_CHOICE" ? { selectedOptionId: p.data.selectedOptionId ?? null } : { text: p.data.text ?? null };
  await db
    .insert(schema.answers)
    .values({ attemptId: a.id, questionId: q.id, ...values })
    .onConflictDoUpdate({ target: [schema.answers.attemptId, schema.answers.questionId], set: values });
  return { ok: true };
}

/** Proba bidali eta saioa itxi (gailu partekatuak). */
export async function submitAttempt(form: FormData) {
  const sessionId = String(form.get("sessionId"));
  const ctx = await sessionForStudent(sessionId);
  if (!ctx) redirect("/ikaslea");
  const a = await db.query.attempts.findFirst({
    where: and(eq(schema.attempts.sessionId, ctx.s.id), eq(schema.attempts.studentId, ctx.st.id)),
  });
  if (a) {
    await finalizeAttempt(a.id);
    await audit({ kind: "student", id: ctx.st.id }, ctx.st.schoolId, "attempt.submitted", a.id);
  }
  await destroySession();
  redirect("/eskerrik-asko");
}
