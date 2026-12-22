import { db, schema } from "@/db";
import type { TestImport } from "./testImport";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Proba bat (bi bertsioekin) datu-basean gordetzen du. */
export async function insertTest(t: TestImport, schoolId: string | null, tx?: Tx) {
  const run = async (q: Tx) => {
    const [test] = await q
      .insert(schema.tests)
      .values({ title: t.title, description: t.description ?? null, stage: t.stage, grade: t.grade ?? null, language: t.language, skill: t.skill, schoolId })
      .returning();
    for (const v of ["A", "B"] as const) {
      const f = t.forms[v];
      if (!f) continue;
      const [form] = await q.insert(schema.testForms).values({ testId: test.id, version: v }).returning();
      const passageIds: string[] = [];
      for (const [i, p] of f.passages.entries()) {
        const [row] = await q.insert(schema.passages).values({ formId: form.id, order: i, title: p.title, body: p.body }).returning();
        passageIds.push(row.id);
      }
      for (const [i, qu] of f.questions.entries()) {
        await q.insert(schema.questions).values({
          formId: form.id,
          passageId: qu.passage !== undefined ? passageIds[qu.passage] : passageIds[0],
          order: i,
          type: qu.type,
          dimension: qu.dimension,
          prompt: qu.prompt,
          options: qu.type === "SINGLE_CHOICE" ? qu.options : null,
          correctOptionId: qu.type === "SINGLE_CHOICE" ? qu.correctOptionId : null,
          rubric: qu.type === "OPEN" ? (qu.rubric as never) : null,
          maxScore: qu.type === "OPEN" ? qu.maxScore : 1,
          modelAnswers: qu.type === "OPEN" ? ((qu.modelAnswers ?? null) as never) : null,
        });
      }
    }
    return test.id;
  };
  return tx ? run(tx) : db.transaction(run);
}
