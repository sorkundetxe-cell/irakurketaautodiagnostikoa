import Link from "next/link";
import { and, count, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { Empty, LevelBadge } from "@/components/ui";
import { YearPicker } from "@/components/YearPicker";
import { accessibleGroupIds } from "@/lib/access";
import { requireSchoolStaff } from "@/lib/auth";
import { groupName } from "@/lib/labels";
import { averageScores, groupSummary } from "@/lib/results";
import { overallScore, SUPPORT_THRESHOLD } from "@/lib/scoring";
import { resolveYear } from "@/lib/years";

export default async function Home({ searchParams }: { searchParams: { ikasturtea?: string } }) {
  const u = await requireSchoolStaff();
  const { years, selected } = await resolveYear(u.schoolId, searchParams.ikasturtea);
  const ids = await accessibleGroupIds(u, selected.id);
  const groups = ids.length
    ? await db.query.groups.findMany({ where: inArray(schema.groups.id, ids), orderBy: (g, { asc }) => [asc(g.stage), asc(g.grade), asc(g.letter)] })
    : [];
  const summaries = await Promise.all(groups.map((g) => groupSummary(g.id)));

  const pendingGrading = ids.length
    ? (
        await db
          .select({ n: count() })
          .from(schema.attempts)
          .innerJoin(schema.testSessions, eq(schema.testSessions.id, schema.attempts.sessionId))
          .where(and(inArray(schema.testSessions.groupId, ids), eq(schema.attempts.status, "SUBMITTED")))
      )[0].n
    : 0;
  const openSessions = ids.length
    ? (await db.select({ n: count() }).from(schema.testSessions).where(and(inArray(schema.testSessions.groupId, ids), isNull(schema.testSessions.closedAt))))[0].n
    : 0;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="h1">Kaixo, {u.name.split(" ")[0]}</h1>
        <YearPicker years={years} selected={selected.startYear} />
      </div>
      {!selected.isCurrent && <p className="alert-info">{selected.label} ikasturtea ikusten ari zara (irakurtzeko).</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/irakasle/zuzentzeko" className="card hover:border-brand-500">
          <div className="text-3xl font-bold">{pendingGrading}</div>
          <div className="muted">proba zuzentzeko zain</div>
        </Link>
        <Link href="/irakasle/saioak" className="card hover:border-brand-500">
          <div className="text-3xl font-bold">{openSessions}</div>
          <div className="muted">proba-saio irekita</div>
        </Link>
        <div className="card">
          <div className="text-3xl font-bold">{summaries.reduce((a, s) => a + s.length, 0)}</div>
          <div className="muted">ikasle zure taldeetan</div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="h2">{u.role === "DIRECTOR" ? "Ikastetxeko taldeak" : "Nire taldeak"}</h2>
        {groups.length === 0 ? (
          <Empty>
            {u.role === "DIRECTOR" ? (
              <>Ez dago talderik ikasturte honetan. <Link className="link" href={`/irakasle/taldeak?ikasturtea=${selected.startYear}`}>Sortu taldeak</Link> edo <Link className="link" href="/irakasle/ikastetxea">pasatu aurreko ikasturteko ikasleak</Link>.</>
            ) : (
              "Oraindik ez duzu talderik esleituta ikasturte honetan. Zuzendaritzak esleitu behar dizkizu."
            )}
          </Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g, i) => {
              const s = summaries[i];
              const avg = overallScore(averageScores(s.map((r) => r.initial)));
              const support = s.filter((r) => (r.postOverall ?? r.initialOverall ?? 101) < SUPPORT_THRESHOLD).length;
              return (
                <Link key={g.id} href={`/irakasle/taldeak/${g.id}`} className="card space-y-2 hover:border-brand-500">
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-bold">{groupName(g)}</span>
                    <LevelBadge score={avg} />
                  </div>
                  <div className="muted">{s.length} ikasle · {support} errefortzua behar dute</div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
