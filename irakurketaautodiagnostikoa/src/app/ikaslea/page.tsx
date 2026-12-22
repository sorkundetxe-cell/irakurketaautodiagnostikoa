import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { Empty, ScoreBars } from "@/components/ui";
import { currentEnrollment, requireStudent } from "@/lib/auth";
import { groupName, PHASE_LABEL } from "@/lib/labels";
import { studentHistory } from "@/lib/results";
import { startAttempt } from "./actions";

export default async function Page() {
  const st = await requireStudent();
  const enr = await currentEnrollment(st.id);
  const sessions = enr
    ? await db.query.testSessions.findMany({
        where: and(eq(schema.testSessions.groupId, enr.groupId), isNull(schema.testSessions.closedAt)),
        with: { test: true, attempts: { where: eq(schema.attempts.studentId, st.id) } },
        orderBy: (s, { desc }) => [desc(s.openedAt)],
      })
    : [];
  const showResults = st.school.showStudentResults;
  const history = showResults ? await studentHistory(st.id) : [];
  const graded = history.filter((h) => h.status === "GRADED");
  const waiting = history.filter((h) => h.status === "SUBMITTED");
  const latest = graded[graded.length - 1];

  return (
    <>
      <div>
        <h1 className="h1">Kaixo!</h1>
        <p className="muted">{st.school.name}{enr ? ` · ${groupName(enr.group)}` : ""}</p>
      </div>

      <section className="card space-y-3">
        <h2 className="h2">Egiteko probak</h2>
        {!enr ? (
          <Empty>Ez zaude talde batean matrikulatuta ikasturte honetan. Esan irakasleari.</Empty>
        ) : sessions.length === 0 ? (
          <Empty>Orain ez dago probarik irekita. Irakasleak irekitzen duenean agertuko da hemen.</Empty>
        ) : (
          <ul className="space-y-3">
            {sessions.map((s) => {
              const a = s.attempts[0];
              const done = a && a.status !== "IN_PROGRESS";
              return (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 p-4">
                  <div>
                    <div className="font-semibold">{s.test.title}{s.test.skill === "ENTZUMENA" ? " (entzumena)" : ""}</div>
                    <div className="muted">{PHASE_LABEL[s.phase]}</div>
                  </div>
                  {done ? (
                    <span className="text-sm font-semibold text-emerald-700">✓ Bidalita</span>
                  ) : (
                    <form action={startAttempt}>
                      <input type="hidden" name="sessionId" value={s.id} />
                      <button className="btn">{a ? "Jarraitu" : "Hasi proba"}</button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {showResults && (
      <section className="card space-y-3">
        <h2 className="h2">Nire emaitzak</h2>
        {latest ? (
          <>
            <p className="muted">Azken proba: {latest.testTitle} · {PHASE_LABEL[latest.phase]} · {latest.date.toLocaleDateString("eu-ES")}</p>
            <ScoreBars scores={latest.scores} />
          </>
        ) : (
          <p className="muted">Oraindik ez duzu emaitzarik.</p>
        )}
        {waiting.length > 0 && <p className="alert-info">{waiting.length} proba irakasleak zuzentzeko zain. Zuzendu ondoren ikusiko dituzu emaitzak.</p>}
        {graded.length > 1 && (
          <details>
            <summary className="cursor-pointer text-sm font-medium">Aurreko emaitzak ({graded.length - 1})</summary>
            <ul className="mt-2 space-y-1 text-sm">
              {graded.slice(0, -1).reverse().map((h) => (
                <li key={h.attemptId}>{h.yearLabel} · {h.groupName} · {h.testTitle} ({PHASE_LABEL[h.phase]}): <b>{h.overall ?? "—"}%</b></li>
              ))}
            </ul>
          </details>
        )}
      </section>
      )}
    </>
  );
}
