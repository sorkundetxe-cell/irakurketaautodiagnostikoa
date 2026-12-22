import Link from "next/link";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionForm } from "@/components/ActionForm";
import { Empty } from "@/components/ui";
import { YearPicker } from "@/components/YearPicker";
import { accessibleGroupIds } from "@/lib/access";
import { requireSchoolStaff } from "@/lib/auth";
import { DIMENSION_LABEL, DIMENSIONS, groupName, MODE_LABEL } from "@/lib/labels";
import { groupSummary, groupTestKinds } from "@/lib/results";
import { SUPPORT_THRESHOLD } from "@/lib/scoring";
import { resolveYear } from "@/lib/years";
import { createIntervention } from "../actions";

export default async function Page({ searchParams }: { searchParams: { ikasturtea?: string; taldea?: string } }) {
  const u = await requireSchoolStaff();
  const { years, selected } = await resolveYear(u.schoolId, searchParams.ikasturtea);
  const ids = await accessibleGroupIds(u, selected.id);
  const groups = ids.length
    ? await db.query.groups.findMany({ where: inArray(schema.groups.id, ids), orderBy: (g, { asc }) => [asc(g.stage), asc(g.grade), asc(g.letter)] })
    : [];
  const list = ids.length
    ? await db.query.interventions.findMany({
        where: and(eq(schema.interventions.schoolId, u.schoolId), inArray(schema.interventions.groupId, ids)),
        with: { group: true, createdBy: true, students: { with: { student: true } } },
        orderBy: (i, { desc }) => [desc(i.startDate)],
      })
    : [];
  const groupId = ids.includes(searchParams.taldea ?? "") ? searchParams.taldea! : groups[0]?.id;
  const summary = groupId ? await groupSummary(groupId, (await groupTestKinds(groupId))[0]) : [];
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="h1">Esku-hartzeak</h1>
        <YearPicker years={years} selected={selected.startYear} />
      </div>
      <p className="muted">
        Erregistratu ikasle bakoitzarekin egindakoa. Horrela, hasierako eta ondorengo proben arteko aldea esku-hartzearekin lotu ahal izango da.
      </p>

      {groups.length > 0 && (
        <section className="card space-y-4">
          <h2 className="h2">Esku-hartze berria</h2>
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <Link key={g.id} href={`?ikasturtea=${selected.startYear}&taldea=${g.id}`} className={g.id === groupId ? "btn" : "btn-secondary"}>
                {groupName(g)}
              </Link>
            ))}
          </div>
          {groupId && (
            <ActionForm action={createIntervention} submitLabel="Erregistratu" className="space-y-3">
              <input type="hidden" name="groupId" value={groupId} />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="strategy">Estrategia / jarduera</label>
                  <input id="strategy" name="strategy" className="input" placeholder="adib. Inferentziak egiteko galdera-jokoa, testu laburrekin" required />
                </div>
                <div>
                  <label className="label" htmlFor="dimension">Landutako dimentsioa</label>
                  <select id="dimension" name="dimension" className="input">
                    <option value="">—</option>
                    {DIMENSIONS.map((d) => <option key={d} value={d}>{DIMENSION_LABEL[d]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="mode">Modua</label>
                  <select id="mode" name="mode" className="input">
                    {Object.entries(MODE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div><label className="label" htmlFor="startDate">Hasiera</label><input id="startDate" name="startDate" type="date" defaultValue={today} className="input" required /></div>
                <div><label className="label" htmlFor="endDate">Amaiera</label><input id="endDate" name="endDate" type="date" className="input" /></div>
                <div><label className="label" htmlFor="sessionCount">Saio kopurua</label><input id="sessionCount" name="sessionCount" type="number" min={0} className="input" /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="notes">Oharrak</label><textarea id="notes" name="notes" rows={2} className="input" /></div>
              </div>
              <fieldset>
                <legend className="label">Ikasleak (gela osoa ez bada) — gorriz, errefortzua behar dutenak</legend>
                <div className="flex flex-wrap gap-2">
                  {summary.filter((s) => s.active).map((s) => {
                    const last = s.postOverall ?? s.initialOverall;
                    const needs = last !== null && last < SUPPORT_THRESHOLD;
                    return (
                      <label key={s.studentId} className={`flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-xs ${needs ? "border-rose-300 bg-rose-50" : "border-stone-300"}`}>
                        <input type="checkbox" name="studentIds" value={s.studentId} defaultChecked={needs} /> {s.label ? `${s.label} · ${s.code}` : s.code}{last !== null ? ` (${last}%)` : ""}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </ActionForm>
          )}
        </section>
      )}

      <section className="card overflow-x-auto">
        {list.length === 0 ? (
          <Empty>Ez dago esku-hartzerik {selected.label} ikasturtean.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Data</th><th>Taldea</th><th>Estrategia</th><th>Dimentsioa</th><th>Modua</th><th>Ikasleak</th><th>Nork</th></tr></thead>
            <tbody>
              {list.map((iv) => (
                <tr key={iv.id}>
                  <td className="whitespace-nowrap">{iv.startDate.toLocaleDateString("eu-ES")}{iv.endDate ? ` – ${iv.endDate.toLocaleDateString("eu-ES")}` : ""}</td>
                  <td>{iv.group ? groupName(iv.group) : "—"}</td>
                  <td>{iv.strategy}{iv.sessionCount ? <div className="muted">{iv.sessionCount} saio</div> : null}</td>
                  <td>{iv.dimension ? DIMENSION_LABEL[iv.dimension] : "—"}</td>
                  <td>{MODE_LABEL[iv.mode]}</td>
                  <td className="font-mono text-xs">{iv.students.map((s) => s.student.label ?? s.student.code).join(", ")}</td>
                  <td>{iv.createdBy.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
