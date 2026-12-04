import { byStudent as byStudentFn } from "@/lib/results";
import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionForm } from "@/components/ActionForm";
import { Empty, StudentName } from "@/components/ui";
import { requireSchoolStaff } from "@/lib/auth";
import { groupName } from "@/lib/labels";
import { currentStartYear, listSchoolYears, yearLabel } from "@/lib/schoolYear";
import { promoteGroup } from "../../actions";

export default async function Page({ searchParams }: { searchParams: { nondik?: string } }) {
  const u = await requireSchoolStaff(["DIRECTOR"]);
  const years = await listSchoolYears(u.schoolId);
  const fromStart = Number(searchParams.nondik) || currentStartYear() - 1;
  const from = years.find((y) => y.startYear === fromStart);
  const groups = from
    ? await db.query.groups.findMany({
        where: and(eq(schema.groups.schoolYearId, from.id), isNull(schema.groups.deletedAt)),
        with: { enrollments: { with: { student: true } } },
        orderBy: (g, { asc }) => [asc(g.stage), asc(g.grade), asc(g.letter)],
      })
    : [];
  const nextYear = years.find((y) => y.startYear === fromStart + 1);
  const already = nextYear
    ? new Set((await db.query.enrollments.findMany({ where: eq(schema.enrollments.schoolYearId, nextYear.id) })).map((e) => e.studentId))
    : new Set<string>();

  return (
    <>
      <div>
        <Link href="/irakasle/ikastetxea" className="link text-sm">← Ikastetxea</Link>
        <h1 className="h1">Mailaz igotzea: {yearLabel(fromStart)} → {yearLabel(fromStart + 1)}</h1>
      </div>
      <div className="flex flex-wrap gap-2">
        {years.filter((y) => y.startYear < currentStartYear() + 1).map((y) => (
          <Link key={y.id} href={`?nondik=${y.startYear}`} className={y.startYear === fromStart ? "btn" : "btn-secondary"}>
            {y.label} → {yearLabel(y.startYear + 1)}
          </Link>
        ))}
      </div>
      <p className="alert-info">
        Ikasle bakoitzeko aukeratu: <b>igo</b> (hurrengo maila; LH6 → DBH1 ikastetxe integratuetan), <b>errepikatu</b> edo <b>joan da</b>. DBH4
        amaitzen dutenak (eta LH6koak LHko ikastetxeetan) “joan da” gisa markatzen dira automatikoki; haien datuak gordeta geratzen dira.
        Ikasturte berrian matrikulatuta daudenak ez dira berriro mugitzen.
      </p>
      {groups.length === 0 ? (
        <Empty>Ez dago talderik {yearLabel(fromStart)} ikasturtean.</Empty>
      ) : (
        groups.map((g) => (
          <section key={g.id} className="card space-y-3">
            <h2 className="h2">{groupName(g)} <span className="text-sm font-normal text-stone-500">({g.enrollments.length} ikasle)</span></h2>
            <ActionForm action={promoteGroup} submitLabel={`Pasatu ${groupName(g)} ${yearLabel(fromStart + 1)}era`} resetOnOk={false}>
              <input type="hidden" name="fromGroupId" value={g.id} />
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {g.enrollments
                  .filter((e) => e.student.active)
                  .sort((a, b) => byStudentFn(a.student, b.student))
                  .map((e) => (
                    <label key={e.id} className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm">
                      <StudentName code={e.student.code} label={e.student.label} />
                      {already.has(e.studentId) ? (
                        <span className="text-xs text-emerald-700">✓ matrikulatuta</span>
                      ) : (
                        <select name={`d_${e.studentId}`} className="input w-36 py-1 text-sm" defaultValue="promote">
                          <option value="promote">Igo</option>
                          <option value="repeat">Errepikatu</option>
                          <option value="leave">Joan da</option>
                        </select>
                      )}
                    </label>
                  ))}
              </div>
            </ActionForm>
          </section>
        ))
      )}
    </>
  );
}
