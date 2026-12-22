import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { formForSession } from "@/lib/attempts";
import { currentEnrollment, requireStudent } from "@/lib/auth";
import TestRunner from "./TestRunner";

export default async function Page({ params }: { params: { id: string } }) {
  const st = await requireStudent();
  const enr = await currentEnrollment(st.id);
  const f = await formForSession(params.id);
  if (!enr || !f || f.session.groupId !== enr.groupId || f.session.closedAt) redirect("/ikaslea");
  const attempt = await db.query.attempts.findFirst({
    where: and(eq(schema.attempts.sessionId, f.session.id), eq(schema.attempts.studentId, st.id)),
    with: { answers: true },
  });
  if (!attempt) redirect("/ikaslea");
  if (attempt.status !== "IN_PROGRESS") redirect("/ikaslea");

  // Ikasleari ez zaio inoiz erantzun zuzena bidaltzen (correctOptionId, errubrika, eredu-erantzunak)
  // Entzumenean testua transkripzioa da, eta paper-moduan ikasleak paperean du testua: ez zaio bidaltzen
  const listening = f.test.skill === "ENTZUMENA";
  const hideText = listening || f.session.paperMode;
  const passages = f.form.passages.map((p) => ({ id: p.id, title: p.title, body: hideText ? "" : p.body }));
  const questions = f.form.questions.map((q) => ({
    id: q.id,
    passageId: q.passageId,
    type: q.type,
    prompt: q.prompt,
    options: q.type === "SINGLE_CHOICE" ? (q.options ?? []) : null,
  }));
  const initial = Object.fromEntries(attempt.answers.map((a) => [a.questionId, a.selectedOptionId ?? a.text ?? ""]));

  return (
    <TestRunner
      sessionId={f.session.id}
      title={f.test.title}
      mode={listening ? (f.session.paperMode ? "paper-listening" : "listening") : f.session.paperMode ? "paper" : "online"}
      passages={passages}
      questions={questions}
      initial={initial}
      largeText={st.largeText}
      language={f.test.language}
    />
  );
}
