import Link from "next/link";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionForm } from "@/components/ActionForm";
import { Empty } from "@/components/ui";
import { YearPicker } from "@/components/YearPicker";
import { accessibleGroupIds } from "@/lib/access";
import { requireSchoolStaff } from "@/lib/auth";
import { groupName } from "@/lib/labels";
import { resolveYear } from "@/lib/years";
import { createGroup } from "../actions";

export default async function Page({ searchParams }: { searchParams: { ikasturtea?: string } }) {
  const u = await requireSchoolStaff();
  const { years, selected } = await resolveYear(u.schoolId, searchParams.ikasturtea);
  const ids = await accessibleGroupIds(u, selected.id);
  const groups = ids.length
    ? await db.query.groups.findMany({
        where: inArray(schema.groups.id, ids),
        with: { enrollments: true, assignments: { with: { staffUser: true } } },
        orderBy: (g, { asc }) => [asc(g.stage), asc(g.grade), asc(g.letter)],
      })
    : [];
  const stages = u.school.type === "IPI" ? ["LH", "DBH"] : [u.school.type];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="h1">Taldeak</h1>
        <YearPicker years={years} selected={selected.startYear} />
      </div>
      <section className="card overflow-x-auto">
        {groups.length === 0 ? (
          <Empty>Ez dago talderik {selected.label} ikasturtean.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Taldea</th><th>Ikasleak</th><th>Irakasleak</th></tr></thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.id}>
                  <td><Link className="link text-base" href={`/irakasle/taldeak/${g.id}`}>{groupName(g)}</Link></td>
                  <td>{g.enrollments.length}</td>
                  <td>{g.assignments.map((a) => a.staffUser.name).join(", ") || <span className="text-stone-400">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {u.role === "DIRECTOR" && (
        <section className="card space-y-3">
          <h2 className="h2">Talde berria ({selected.label})</h2>
          <ActionForm action={createGroup} submitLabel="Sortu taldea" className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="startYear" value={selected.startYear} />
            <div>
              <label className="label" htmlFor="stage">Etapa</label>
              <select id="stage" name="stage" className="input w-28">{stages.map((s) => <option key={s}>{s}</option>)}</select>
            </div>
            <div>
              <label className="label" htmlFor="grade">Maila</label>
              <select id="grade" name="grade" className="input w-24">{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select>
            </div>
            <div>
              <label className="label" htmlFor="letter">Letra</label>
              <input id="letter" name="letter" defaultValue="A" maxLength={2} className="input w-20 uppercase" />
            </div>
          </ActionForm>
        </section>
      )}
    </>
  );
}
