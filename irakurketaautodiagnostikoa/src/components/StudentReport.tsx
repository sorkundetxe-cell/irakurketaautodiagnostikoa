import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { DIMENSION_LABEL, DIMENSIONS, groupName, MODE_LABEL, PHASE_LABEL, STATUS_LABEL, type Dimension } from "@/lib/labels";
import { studentHistory } from "@/lib/results";
import { yearLabel } from "@/lib/schoolYear";
import { Empty, LevelBadge, LevelLegend, ScoreBars, TrendChart } from "./ui";

const fmt = (d: Date) => d.toLocaleDateString("eu-ES", { year: "numeric", month: "2-digit", day: "2-digit" });

/** Ikaslearen ibilbide osoa: matrikulak, emaitzak ikasturtez ikasturte, eboluzioa eta esku-hartzeak. */
export async function StudentReport({ studentId }: { studentId: string }) {
  const enrollments = await db.query.enrollments.findMany({
    where: eq(schema.enrollments.studentId, studentId),
    with: { group: true, schoolYear: true },
  });
  enrollments.sort((a, b) => a.schoolYear.startYear - b.schoolYear.startYear);
  const history = await studentHistory(studentId);
  const graded = history.filter((h) => h.status === "GRADED");
  const usedDims = DIMENSIONS.filter((d) => history.some((h) => h.scores[d] !== undefined)) as Dimension[];
  const latest = graded[graded.length - 1];
  const ivs = await db.query.interventionStudents.findMany({
    where: eq(schema.interventionStudents.studentId, studentId),
    with: { intervention: true },
  });

  return (
    <div className="space-y-6">
      <section className="card space-y-2">
        <h2 className="h2">Ibilbidea ikastetxean</h2>
        {enrollments.length === 0 ? (
          <p className="muted">Ez dago matrikularik.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {enrollments.map((e) => (
              <span key={e.id} className="rounded-full bg-stone-100 px-3 py-1 text-sm">
                {yearLabel(e.schoolYear.startYear)}: <b>{groupName(e.group)}</b>{e.repeating ? " (errepikatzen)" : ""}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Azken emaitza zuzendua</h2>
        {latest ? (
          <>
            <p className="muted">{latest.testTitle} · {PHASE_LABEL[latest.phase]} · {latest.yearLabel} ({latest.groupName}) · {fmt(latest.date)}</p>
            <ScoreBars scores={latest.scores} />
          </>
        ) : (
          <p className="muted">Oraindik ez dago proba zuzendurik.</p>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Eboluzioa (emaitza orokorra)</h2>
        <TrendChart points={graded.map((h) => ({ label: `${h.groupName} ${h.phase === "INITIAL" ? "H" : "O"}`, value: h.overall }))} />
        <p className="muted">H = hasierako proba (A bertsioa) · O = esku-hartzearen ondorengoa (B bertsioa)</p>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Proba guztiak</h2>
        <LevelLegend />
        {history.length === 0 ? (
          <Empty>Ez dago probarik.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Ikasturtea</th><th>Taldea</th><th>Proba</th><th>Fasea</th><th>Data</th><th>Egoera</th>
                  {usedDims.map((d) => <th key={d} className="text-center">{DIMENSION_LABEL[d]}</th>)}
                  <th className="text-center">Orokorra</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.attemptId}>
                    <td>{h.yearLabel}</td><td>{h.groupName}</td><td>{h.testTitle} ({h.version})</td><td>{PHASE_LABEL[h.phase]}</td>
                    <td className="whitespace-nowrap">{fmt(h.date)}</td><td>{STATUS_LABEL[h.status]}</td>
                    {usedDims.map((d) => <td key={d} className="text-center"><LevelBadge score={h.scores[d]} /></td>)}
                    <td className="text-center"><LevelBadge score={h.overall} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Esku-hartzeak</h2>
        {ivs.length === 0 ? (
          <p className="muted">Ez dago esku-hartzerik erregistratuta.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {ivs
              .map((x) => x.intervention)
              .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
              .map((iv) => (
                <li key={iv.id} className="rounded-lg border border-stone-200 p-3">
                  <b>{iv.strategy}</b>
                  {iv.dimension && <> · {DIMENSION_LABEL[iv.dimension]}</>} · {MODE_LABEL[iv.mode]}
                  <div className="muted">
                    {fmt(iv.startDate)}{iv.endDate ? ` – ${fmt(iv.endDate)}` : ""}{iv.sessionCount ? ` · ${iv.sessionCount} saio` : ""}
                  </div>
                  {iv.notes && <p className="mt-1">{iv.notes}</p>}
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
