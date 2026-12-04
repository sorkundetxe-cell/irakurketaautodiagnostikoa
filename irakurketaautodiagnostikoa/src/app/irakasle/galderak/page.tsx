import Link from "next/link";
import { ItemAnalysisView } from "@/components/ItemAnalysisView";
import { Empty } from "@/components/ui";
import { requireSchoolStaff } from "@/lib/auth";
import { analyzeTest, testsWithData } from "@/lib/itemAnalysis";
import { listSchoolYears } from "@/lib/schoolYear";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: { ikasturtea?: string; proba?: string } }) {
  const u = await requireSchoolStaff(["DIRECTOR"]);
  const years = await listSchoolYears(u.schoolId);
  const all = searchParams.ikasturtea === "denak";
  const selected = years.find((y) => String(y.startYear) === searchParams.ikasturtea) ?? years.find((y) => y.isCurrent)!;
  const filter = { schoolId: u.schoolId, startYear: all ? undefined : selected.startYear };
  const tests = await testsWithData(filter);
  const testId = tests.find((t) => t.testId === searchParams.proba)?.testId ?? tests[0]?.testId;
  const stats = testId ? await analyzeTest(testId, filter) : null;
  const yParam = all ? "denak" : String(selected.startYear);

  return (
    <>
      <div>
        <h1 className="h1">Galderen analisia</h1>
        <p className="muted">Zure ikastetxeko emaitzetan oinarrituta: galdera bakoitza zenbat ikaslek asmatu duten eta ondo bereizten duen. Probak berrikusteko eta balidatzeko.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {years.map((y) => (
          <Link key={y.id} href={`?ikasturtea=${y.startYear}`} className={`rounded-full px-3 py-1 text-sm ${!all && y.id === selected.id ? "bg-brand-500 text-white" : "bg-stone-100"}`}>{y.label}</Link>
        ))}
        <Link href="?ikasturtea=denak" className={`rounded-full px-3 py-1 text-sm ${all ? "bg-brand-500 text-white" : "bg-stone-100"}`}>Ikasturte guztiak</Link>
      </div>
      {tests.length === 0 ? (
        <Empty>Ez dago bidalitako probarik aukeratutako epean.</Empty>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {tests.map((t) => (
              <Link key={t.testId} href={`?ikasturtea=${yParam}&proba=${t.testId}`} className={`rounded-lg border px-3 py-1.5 text-sm ${t.testId === testId ? "border-brand-500 bg-brand-50 font-semibold" : "border-stone-300"}`}>
                {t.title} <span className="text-stone-500">({t.n})</span>
              </Link>
            ))}
          </div>
          {stats && <ItemAnalysisView stats={stats} />}
        </>
      )}
    </>
  );
}
