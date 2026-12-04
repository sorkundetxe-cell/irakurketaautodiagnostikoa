import { byStudent as byStudentFn } from "@/lib/results";
import Link from "next/link";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { Empty } from "@/components/ui";
import { YearPicker } from "@/components/YearPicker";
import { accessibleGroupIds } from "@/lib/access";
import { requireSchoolStaff } from "@/lib/auth";
import { groupName } from "@/lib/labels";
import { resolveYear } from "@/lib/years";

export default async function Page({ searchParams }: { searchParams: { ikasturtea?: string } }) {
  const u = await requireSchoolStaff();
  const { years, selected } = await resolveYear(u.schoolId, searchParams.ikasturtea);
  const ids = await accessibleGroupIds(u, selected.id);
  const groups = ids.length
    ? await db.query.groups.findMany({
        where: inArray(schema.groups.id, ids),
        with: { enrollments: { with: { student: true } } },
        orderBy: (g, { asc }) => [asc(g.stage), asc(g.grade), asc(g.letter)],
      })
    : [];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="h1">Txostenak</h1>
        <YearPicker years={years} selected={selected.startYear} />
      </div>
      <p className="muted">
        Txostenak nabigatzailetik inprimatu edo PDF gisa gorde daitezke (“Inprimatu” → “Gorde PDF gisa”). CSV fitxategiek ikasturtea, fasea eta
        dimentsio guztiak dituzte, Excel-en irekitzeko.
      </p>
      {u.role === "DIRECTOR" && (
        <section className="card flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="h2">Ikastetxe osoa · {selected.label}</h2>
            <p className="muted">Talde guztien emaitzak CSV fitxategi bakarrean.</p>
          </div>
          <a className="btn" href={`/api/esportatu?ikasturtea=${selected.startYear}`}>Deskargatu CSV</a>
        </section>
      )}
      {groups.length === 0 ? (
        <Empty>Ez dago talderik {selected.label} ikasturtean.</Empty>
      ) : (
        groups.map((g) => (
          <section key={g.id} className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="h2">{groupName(g)}</h2>
              <div className="flex gap-2">
                <Link className="btn-secondary" href={`/irakasle/txostenak/taldea/${g.id}`}>Gelako txostena</Link>
                <a className="btn-secondary" href={`/api/esportatu?taldea=${g.id}`}>CSV</a>
              </div>
            </div>
            <details>
              <summary className="cursor-pointer text-sm font-medium">Ikasleen txostenak ({g.enrollments.length})</summary>
              <div className="mt-2 flex flex-wrap gap-2">
                {g.enrollments
                  .sort((a, b) => byStudentFn(a.student, b.student))
                  .map((e) => (
                    <Link key={e.id} className="rounded-lg border border-stone-300 px-2 py-1 font-mono text-xs hover:bg-stone-100" href={`/irakasle/txostenak/ikaslea/${e.studentId}`}>
                      {e.student.label ? <><b className="font-sans">{e.student.label}</b> </> : null}{e.student.code}
                    </Link>
                  ))}
              </div>
            </details>
          </section>
        ))
      )}
    </>
  );
}
