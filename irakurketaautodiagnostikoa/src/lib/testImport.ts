import { z } from "zod";
import { DIMENSIONS } from "./labels";

const levels = z.object({ "3": z.string(), "2": z.string(), "1": z.string(), "0": z.string() }).partial();

const question = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("SINGLE_CHOICE"),
    dimension: z.enum(DIMENSIONS),
    prompt: z.string().min(1),
    passage: z.number().int().min(0).optional(),
    options: z.array(z.object({ id: z.string().min(1), text: z.string().min(1) })).min(2),
    correctOptionId: z.string().min(1),
  }),
  z.object({
    type: z.literal("OPEN"),
    dimension: z.enum(DIMENSIONS),
    prompt: z.string().min(1),
    passage: z.number().int().min(0).optional(),
    // Puntuazio maximoa: 3 (0-3, lehenetsia) edo 1 (0/1, zuzena-okerra). Errubrikak 0..maxScore maila guztiak behar ditu.
    maxScore: z.number().int().min(1).max(3).default(3),
    rubric: levels,
    modelAnswers: levels.optional(),
  }),
]);

const form = z.object({
  // Entzumenean: entzungaiaren transkripzioa (irakasleak bakarrik ikusten du); aukerakoa
  passages: z.array(z.object({ title: z.string().min(1), body: z.string().min(1) })).default([]),
  questions: z.array(question).min(1),
});

/** Proba baten JSON formatua (A eta B bertsio baliokideak). Ikus docs/proba-formatua.md */
export const testImportSchema = z
  .object({
    title: z.string().min(3),
    description: z.string().optional(),
    stage: z.enum(["LH", "DBH"]),
    grade: z.number().int().min(1).max(6).nullable().optional(),
    language: z.enum(["eu", "es", "en"]).default("eu"),
    skill: z.enum(["IRAKURMENA", "ENTZUMENA"]).default("IRAKURMENA"),
    // B aukerakoa da: ez badago, ondorengo proban A bertsioa erabiltzen da
    forms: z.object({ A: form, B: form.optional() }),
  })
  .superRefine((t, ctx) => {
    for (const v of ["A", "B"] as const) {
      const f = t.forms[v];
      if (!f) continue;
      f.questions.forEach((q, i) => {
        if (q.type !== "OPEN") return;
        for (let k = 0; k <= q.maxScore; k++)
          if (!q.rubric[String(k) as "0"]) ctx.addIssue({ code: "custom", message: `${v} bertsioa, ${i + 1}. galdera: errubrikak "${k}" maila behar du.` });
      });
      if (t.skill === "IRAKURMENA" && f.passages.length === 0)
        ctx.addIssue({ code: "custom", message: `${v} bertsioa: irakurmen-proba batek testu bat behar du gutxienez.` });
      f.questions.forEach((q, i) => {
        if (q.type === "SINGLE_CHOICE" && !q.options.some((o) => o.id === q.correctOptionId))
          ctx.addIssue({ code: "custom", message: `${v} bertsioa, ${i + 1}. galdera: correctOptionId ez dago aukeren artean.` });
        if (q.passage !== undefined && q.passage >= f.passages.length)
          ctx.addIssue({ code: "custom", message: `${v} bertsioa, ${i + 1}. galdera: passage indizea okerra.` });
      });
    }
    if (t.stage === "DBH" && t.grade && t.grade > 4) ctx.addIssue({ code: "custom", message: "DBHn maila 1-4 artekoa da." });
  });

export type TestImport = z.infer<typeof testImportSchema>;
