import Link from "next/link";
import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionForm } from "@/components/ActionForm";
import { Empty } from "@/components/ui";
import { YearPicker } from "@/components/YearPicker";
import { accessibleGroupIds } from "@/lib/access";
import { requireSchoolStaff } from "@/lib/auth";
import { groupName, LANGUAGE_LABEL, PHASE_LABEL } from "@/lib/labels";
import { resolveYear } from "@/lib/years";
import { openSession } from "../actions";

export default async function Page({ searchParams }: { searchParams: { ikasturtea?: string } }) {
  const u = await requireSchoolStaff();
  const { years, selected } = await resolveYear(u.schoolId, searchParams.ikasturtea);
  const ids = await accessibleGroupIds(u, selected.id);
  const sessions = ids.length
    ? await db.query.testSessions.findMany({
        where: inArray(schema.testSessions.groupId, ids),
        with: { group: true, test: true, attempts: true, openedBy: true },
        orderBy: (s, { desc }) => [desc(s.openedAt)],
      })
    : [];
  const groups = ids.length
    ? await db.query.groups.findMany({ where: inArray(schema.groups.id, ids), orderBy: (g, { asc }) => [asc(g.stage), asc(g.grade), asc(g.letter)] })
    : [];
  const tests = await db.query.tests.findMany({
    where: and(eq(schema.tests.active, true), or(isNull(schema.tests.schoolId), eq(schema.tests.schoolId, u.schoolId))),
    orderBy: (t, { asc }) => [asc(t.stage), asc(t.grade)],
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="h1">Proba-saioak</h1>
        <YearPicker years={years} selected={selected.startYear} />
      </div>

      {selected.isCurrent && (
        <section className="card space-y-3">
          <h2 className="h2">Saio berria ireki</h2>
          <p className="muted">
            Ikasleek saioa irekita dagoen bitartean bakarrik egin dezakete proba. Hasierako proban <b>A</b> bertsioa erabiltzen da, eta
            esku-hartzearen ondorengoan <b>B</b> bertsioa (zailtasun bera, testu desberdinak).
          </p>
          {groups.length === 0 || tests.length === 0 ? (
            <Empty>{groups.length === 0 ? "Ez duzu talderik ikasturte honetan." : "Ez dago proba aktiborik. Administratzaileak inportatu behar ditu."}</Empty>
          ) : (
            <ActionForm action={openSession} submitLabel="Ireki saioa" className="flex flex-wrap items-end gap-3">
              <div>
                <label className="label" htmlFor="groupId">Taldea</label>
                <select id="groupId" name="groupId" className="input w-36">{groups.map((g) => <option key={g.id} value={g.id}>{groupName(g)}</option>)}</select>
              </div>
              <div>
                <label className="label" htmlFor="testId">Proba</label>
                <select id="testId" name="testId" className="input w-72">
                  {tests.map((t) => <option key={t.id} value={t.id}>{t.stage}{t.grade ?? ""} · {t.title} ({LANGUAGE_LABEL[t.language] ?? t.language})</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="phase">Fasea</label>
                <select id="phase" name="phase" className="input w-64">
                  <option value="INITIAL">{PHASE_LABEL.INITIAL} (A)</option>
                  <option value="POST">{PHASE_LABEL.POST} (B)</option>
                </select>
              </div>
            </ActionForm>
          )}
        </section>
      )}

      <section className="card overflow-x-auto">
        {sessions.length === 0 ? (
          <Empty>Ez dago saiorik {selected.label} ikasturtean.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Data</th><th>Taldea</th><th>Proba</th><th>Fasea</th><th>Bidalitakoak</th><th>Zuzentzeko</th><th>Egoera</th></tr></thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td className="whitespace-nowrap"><Link className="link" href={`/irakasle/saioak/${s.id}`}>{s.openedAt.toLocaleDateString("eu-ES")}</Link></td>
                  <td>{groupName(s.group)}</td>
                  <td>{s.test.title} ({s.version})</td>
                  <td>{PHASE_LABEL[s.phase]}</td>
                  <td>{s.attempts.filter((a) => a.status !== "IN_PROGRESS").length}</td>
                  <td>{s.attempts.filter((a) => a.status === "SUBMITTED").length}</td>
                  <td>{s.closedAt ? "Itxita" : <span className="font-semibold text-emerald-700">Irekita</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
