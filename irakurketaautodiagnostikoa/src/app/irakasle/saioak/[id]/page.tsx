import { testLabel } from "@/lib/labels";
import { byStudent as byStudentFn } from "@/lib/results";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { LevelBadge, StudentName } from "@/components/ui";
import { assertGroupAccess } from "@/lib/access";
import { formForSession } from "@/lib/attempts";
import { requireSchoolStaff } from "@/lib/auth";
import { DIMENSION_LABEL, groupName, PHASE_LABEL, STATUS_LABEL } from "@/lib/labels";
import { scoresForAttempts } from "@/lib/results";
import { overallScore } from "@/lib/scoring";
import { allowRetake, closeSession, deleteAttempt } from "../../actions";

export default async function Page({ params }: { params: { id: string } }) {
  const u = await requireSchoolStaff();
  const s = await db.query.testSessions.findFirst({ where: eq(schema.testSessions.id, params.id), with: { group: { with: { enrollments: { with: { student: true } } } }, test: true } });
  if (!s) notFound();
  await assertGroupAccess(u, s.groupId);
  const f = await formForSession(s.id);
  const attempts = await db.query.attempts.findMany({ where: eq(schema.attempts.sessionId, s.id), with: { answers: true } });
  const byStudent = new Map(attempts.map((a) => [a.studentId, a]));
  const scores = await scoresForAttempts(attempts.map((a) => a.id));
  const openQs = f?.form.questions.filter((q) => q.type === "OPEN") ?? [];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/irakasle/saioak" className="link text-sm">← Proba-saioak</Link>
          <h1 className="h1">{testLabel(s.test)} · {groupName(s.group)}</h1>
          <p className="muted">{PHASE_LABEL[s.phase]} · {s.version} bertsioa · {s.openedAt.toLocaleString("eu-ES")}{s.paperMode ? " · paperetik pasatzeko" : ""}</p>
        </div>
        <form action={closeSession}>
          <input type="hidden" name="sessionId" value={s.id} />
          {s.closedAt ? (
            <button name="reopen" value="1" className="btn-secondary">Berriro ireki</button>
          ) : (
            <button className="btn">Itxi saioa</button>
          )}
        </form>
      </div>
      {!s.closedAt && <p className="alert-info">Saioa irekita dago. Ixtean, amaitu gabeko probak bidalitzat hartuko dira (erantzundakoa gordeta dago).</p>}

      {openQs.length > 0 && (
        <section className="card space-y-2">
          <h2 className="h2">Galdera irekiak zuzendu</h2>
          <ul className="space-y-1">
            {openQs.map((q, i) => {
              const pending = attempts.filter((a) => a.status !== "IN_PROGRESS" && a.answers.some((x) => x.questionId === q.id && x.teacherScore === null)).length;
              return (
                <li key={q.id} className="flex items-center gap-3 text-sm">
                  <Link className="link" href={`/irakasle/saioak/${s.id}/zuzendu?galdera=${q.id}`}>{i + 1}. {q.prompt.slice(0, 90)}{q.prompt.length > 90 ? "…" : ""}</Link>
                  <span className="text-xs text-stone-500">{DIMENSION_LABEL[q.dimension]}</span>
                  {pending > 0 ? <span className="rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-800">{pending} zain</span> : <span className="text-xs text-emerald-700">✓</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Ikaslea</th><th>Egoera</th><th>Emaitza</th><th></th></tr></thead>
          <tbody>
            {s.group.enrollments
              .filter((e) => e.student.active)
              .sort((a, b) => byStudentFn(a.student, b.student))
              .map((e) => {
                const a = byStudent.get(e.studentId);
                return (
                  <tr key={e.id}>
                    <td><StudentName code={e.student.code} label={e.student.label} /></td>
                    <td>{a ? STATUS_LABEL[a.status] : <span className="text-stone-400">Hasi gabe</span>}</td>
                    <td>{a && a.status === "GRADED" ? <LevelBadge score={overallScore(scores.get(a.id) ?? {})} /> : "—"}</td>
                    <td>
                      <div className="flex flex-wrap items-start gap-2">
                        {a && a.status !== "IN_PROGRESS" && (
                          <form action={allowRetake}>
                            <input type="hidden" name="attemptId" value={a.id} />
                            <button className="btn-secondary px-3 py-1 text-xs">Berriro egiten utzi</button>
                          </form>
                        )}
                        {a && (
                          <details className="text-xs">
                            <summary className="cursor-pointer rounded-lg border border-rose-200 px-3 py-1 text-rose-700 hover:bg-rose-50">Saiakera ezabatu</summary>
                            <form action={deleteAttempt} className="mt-2 space-y-1 rounded-lg border border-rose-200 bg-rose-50 p-2">
                              <input type="hidden" name="attemptId" value={a.id} />
                              <input type="hidden" name="confirm" value="EZABATU" />
                              <p>Erantzun guztiak behin betiko ezabatuko dira. Ikasleak berriro egin ahal izango du, hutsetik.</p>
                              <button className="btn-danger px-3 py-1 text-xs">Bai, ezabatu</button>
                            </form>
                          </details>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </section>
    </>
  );
}
