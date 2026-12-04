import Link from "next/link";
import { ItemAnalysisView } from "@/components/ItemAnalysisView";
import { requireStaff } from "@/lib/auth";
import { analyzeTest, testsWithData } from "@/lib/itemAnalysis";
import { currentStartYear, yearLabel } from "@/lib/schoolYear";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Administratzailea: galderen analisia ikastetxe GUZTIEN datuekin (agregatuak bakarrik). */
export default async function Page({ searchParams }: { searchParams: { ikasturtea?: string; proba?: string } }) {
  await requireStaff(["ADMIN"]);
  const cur = currentStartYear();
  const yearOpts = [cur, cur - 1, cur - 2];
  const startYear = searchParams.ikasturtea && searchParams.ikasturtea !== "denak" ? Number(searchParams.ikasturtea) : undefined;
  const filter = { startYear };
  const tests = await testsWithData(filter);
  const testId = tests.find((t) => t.testId === searchParams.proba)?.testId ?? tests[0]?.testId;
  const stats = testId ? await analyzeTest(testId, filter) : null;
  const yParam = startYear ? String(startYear) : "denak";
  return (
    <>
      <div>
        <h1 className="h1">Galderen analisia (ikastetxe guztiak)</h1>
        <p className="muted">Ikastetxe guztietako erantzunak batera. Ez da ikasle edo ikastetxe bakar baten daturik erakusten.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="?ikasturtea=denak" className={`rounded-full px-3 py-1 text-sm ${!startYear ? "bg-brand-500 text-white" : "bg-stone-100"}`}>Ikasturte guztiak</Link>
        {yearOpts.map((y) => (
          <Link key={y} href={`?ikasturtea=${y}`} className={`rounded-full px-3 py-1 text-sm ${startYear === y ? "bg-brand-500 text-white" : "bg-stone-100"}`}>{yearLabel(y)}</Link>
        ))}
      </div>
      {tests.length === 0 ? (
        <p className="muted">Oraindik ez dago bidalitako probarik.</p>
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
