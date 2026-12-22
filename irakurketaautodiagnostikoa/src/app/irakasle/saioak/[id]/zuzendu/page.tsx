import { byStudent as byStudentFn } from "@/lib/results";
import Link from "next/link";
import { PassageBody } from "@/components/PassageBody";
import { and, eq, isNotNull } from "drizzle-orm";
import { suggestScores, type Example } from "@/lib/gradeSuggest";
import { AcceptSuggestions } from "./AcceptSuggestions";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { ActionForm } from "@/components/ActionForm";
import { assertGroupAccess } from "@/lib/access";
import { formForSession } from "@/lib/attempts";
import { requireSchoolStaff } from "@/lib/auth";
import { DIMENSION_LABEL, DIMENSION_HELP } from "@/lib/labels";
import { saveGrades } from "../../../actions";
import { StudentName } from "@/components/ui";

const LEVEL_TITLES: Record<string, string> = { "3": "3 · Osoa", "2": "2 · Partziala", "1": "1 · Minimoa", "0": "0 · Okerra" };
const LEVEL_TITLES_01: Record<string, string> = { "1": "1 · Zuzena", "0": "0 · Okerra" };

export default async function Page({ params, searchParams }: { params: { id: string }; searchParams: { galdera?: string } }) {
  const u = await requireSchoolStaff();
  const f = await formForSession(params.id);
  if (!f) notFound();
  await assertGroupAccess(u, f.session.groupId);
  const openQs = f.form.questions.filter((q) => q.type === "OPEN");
  const q = openQs.find((x) => x.id === searchParams.galdera) ?? openQs[0];
  if (!q) notFound();
  const idx = openQs.indexOf(q);
  const passage = f.form.passages.find((p) => p.id === q.passageId);
  const rows = await db
    .select({ answer: schema.answers, code: schema.students.code, label: schema.students.label, status: schema.attempts.status })
    .from(schema.answers)
    .innerJoin(schema.attempts, eq(schema.attempts.id, schema.answers.attemptId))
    .innerJoin(schema.students, eq(schema.students.id, schema.attempts.studentId))
    .where(and(eq(schema.attempts.sessionId, f.session.id), eq(schema.answers.questionId, q.id)));
  const toGrade = rows.filter((r) => r.status !== "IN_PROGRESS").sort(byStudentFn);
  const next = openQs[idx + 1];

  // Zuzenketa-proposamena: galdera honi irakasleek (ikastetxe guztietan) emandako puntuazioetatik ikasita.
  // Beste ikasleen testuak ez dira inoiz erakusten; proposamena kalkulatzeko bakarrik erabiltzen dira.
  const graded = await db
    .select({ id: schema.answers.id, text: schema.answers.text, score: schema.answers.teacherScore })
    .from(schema.answers)
    .where(and(eq(schema.answers.questionId, q.id), isNotNull(schema.answers.teacherScore)))
    .limit(3000);
  const examples: Example[] = [
    ...graded.filter((g) => g.text?.trim()).map((g) => ({ id: g.id, text: g.text!, score: g.score! })),
    ...(["3", "2", "1", "0"] as const).filter((k) => q.modelAnswers?.[k]).map((k) => ({ text: q.modelAnswers![k]!, score: Number(k), weight: 2 })),
  ];
  const suggestions = suggestScores(toGrade.map((r) => ({ id: r.answer.id, text: r.answer.text })), examples, q.maxScore || 3);
  const learnedFrom = graded.length;
  const isListening = f.test.skill === "ENTZUMENA";
  const max = q.maxScore || 3;
  const scoreRange = Array.from({ length: max + 1 }, (_, i) => i);
  const scoreKeys = scoreRange.map(String).reverse() as ("0" | "1" | "2" | "3")[];

  return (
    <>
      <div>
        <Link href={`/irakasle/saioak/${f.session.id}`} className="link text-sm">← Saioa</Link>
        <h1 className="h1">Zuzenketa · {idx + 1}/{openQs.length} galdera irekia</h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          {passage && (
            <details className="card" open={false}>
              <summary className="cursor-pointer font-semibold">{isListening ? "Entzungaiaren transkripzioa" : "Testua"}: {passage.title}</summary>
              <PassageBody body={passage.body} className="mt-3 max-h-80 overflow-y-auto text-sm" />
            </details>
          )}
          <div className="card space-y-2">
            <p className="text-xs font-semibold uppercase text-stone-500">{DIMENSION_LABEL[q.dimension]} — {DIMENSION_HELP[q.dimension]}</p>
            <p className="font-semibold">{q.prompt}</p>
          </div>
          <div className="card space-y-2 text-sm">
            <h2 className="font-semibold">Errubrika</h2>
            {scoreKeys.map((k) => (
              <div key={k}>
                <b>{(q.maxScore === 1 ? LEVEL_TITLES_01 : LEVEL_TITLES)[k] ?? k}:</b> {q.rubric?.[k]}
                {q.modelAnswers?.[k] && <div className="ml-3 italic text-stone-600">Adib.: “{q.modelAnswers[k]}”</div>}
              </div>
            ))}
            <p className="muted pt-2">Ortografia eta gramatika ez dira kontuan hartzen ulermenaren notan. Erabili “idazmen-oharra” horretarako.</p>
          </div>
        </aside>

        <ActionForm action={saveGrades} submitLabel="Gorde zuzenketak" resetOnOk={false} className="space-y-3">
          <input type="hidden" name="sessionId" value={f.session.id} />
          {toGrade.length === 0 && <p className="muted">Oraindik ez dago bidalitako erantzunik.</p>}
          {toGrade.length > 0 && (
            <div className="alert-info flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                <b>Proposamenak</b> (marra etenarekin): galdera honi irakasleek emandako {learnedFrom} puntuazioetatik eta eredu-erantzunetatik ikasita.
                Zenbat eta gehiago zuzendu, orduan eta hobeak. Zuk erabakitzen duzu.
              </span>
              <AcceptSuggestions />
            </div>
          )}
          {toGrade.map(({ answer: a, code, label }) => {
            const sug = suggestions.get(a.id);
            return (
            <div key={a.id} className="card space-y-2">
              <input type="hidden" name="answerId" value={a.id} />
              <div className="flex items-center justify-between">
                <span className="text-sm"><StudentName code={code} label={label} /></span>
                <span className="flex items-center gap-2 text-xs">
                  {sug ? (
                    <span className={`rounded-full border border-dashed px-2 py-0.5 ${sug.confidence === "altua" ? "border-emerald-500 text-emerald-800" : sug.confidence === "ertaina" ? "border-amber-500 text-amber-800" : "border-stone-400 text-stone-600"}`} title={`Antzeko ${sug.basedOn} erantzunetan oinarrituta`}>
                      Proposamena: <b>{sug.score}</b> · konfiantza {sug.confidence}
                    </span>
                  ) : (
                    <span className="text-stone-400">Proposamenik ez (adibide gutxi)</span>
                  )}
                  {a.teacherScore !== null && <span className="text-emerald-700">Zuzenduta: {a.teacherScore}</span>}
                </span>
              </div>
              <p className="reading-text whitespace-pre-line rounded-lg bg-stone-50 p-3">{a.text?.trim() || <i className="text-stone-400">(hutsik — 0 automatikoki)</i>}</p>
              <fieldset className="flex flex-wrap gap-2" aria-label="Puntuazioa">
                {scoreRange.map((n) => (
                  <label key={n} className={`flex cursor-pointer items-center gap-1 rounded-lg border px-3 py-1.5 text-sm has-[:checked]:border-solid has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 ${sug && sug.score === n ? "border-2 border-dashed border-brand-400" : "border-stone-300"}`}>
                    <input type="radio" name={`score_${a.id}`} value={n} defaultChecked={a.teacherScore === n} data-suggested={sug && sug.score === n ? "1" : undefined} /> {n}
                  </label>
                ))}
              </fieldset>
              <div className="grid gap-2 sm:grid-cols-2">
                <input name={`comment_${a.id}`} defaultValue={a.comment ?? ""} placeholder="Iruzkina (aukerakoa)" className="input text-sm" />
                <input name={`writing_${a.id}`} defaultValue={a.writingNote ?? ""} placeholder="Idazmen-oharra (ez du notan eraginik)" className="input text-sm" />
              </div>
            </div>
            );
          })}
        </ActionForm>
      </div>
      {next && (
        <Link className="btn-secondary" href={`/irakasle/saioak/${f.session.id}/zuzendu?galdera=${next.id}`}>Hurrengo galdera →</Link>
      )}
    </>
  );
}
