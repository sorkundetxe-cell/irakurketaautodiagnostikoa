import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { PrintButton } from "@/components/PrintButton";
import { LevelBadge, LevelLegend, ScoreBars, StudentName } from "@/components/ui";
import { assertGroupAccess } from "@/lib/access";
import { audit, requireSchoolStaff } from "@/lib/auth";
import { DIMENSION_LABEL, DIMENSIONS, groupName, type Dimension } from "@/lib/labels";
import { averageScores, groupSummary, groupTestKinds, kindKey, parseKind } from "@/lib/results";
import { KindPicker } from "@/components/KindPicker";
import { SkillComparison } from "@/components/SkillComparison";
import { LANGUAGE_LABEL, SKILL_LABEL } from "@/lib/labels";
import { levelFor, LEVELS, overallScore, SUPPORT_THRESHOLD } from "@/lib/scoring";
import { yearLabel } from "@/lib/schoolYear";

export default async function Page({ params, searchParams }: { params: { id: string }; searchParams: { mota?: string } }) {
  const u = await requireSchoolStaff();
  await assertGroupAccess(u, params.id);
  const g = await db.query.groups.findFirst({ where: eq(schema.groups.id, params.id), with: { schoolYear: true } });
  if (!g) return null;
  await audit({ kind: "staff", id: u.id }, u.schoolId, "report.group.viewed", g.id);
  const kinds = await groupTestKinds(g.id);
  const wanted = parseKind(searchParams.mota);
  const kind = kinds.find((k) => wanted && kindKey(k) === kindKey(wanted)) ?? kinds[0];
  const rows = (await groupSummary(g.id, kind)).filter((r) => r.active);
  const avgI = averageScores(rows.map((r) => r.initial));
  const avgP = averageScores(rows.map((r) => r.post));
  const dims = DIMENSIONS.filter((d) => avgI[d] !== undefined || avgP[d] !== undefined) as Dimension[];
  const distribution = LEVELS.map((l) => ({ ...l, n: rows.filter((r) => levelFor(r.postOverall ?? r.initialOverall)?.key === l.key).length }));
  const support = rows.filter((r) => (r.postOverall ?? r.initialOverall ?? 101) < SUPPORT_THRESHOLD);
  const withBoth = rows.filter((r) => r.initialOverall !== null && r.postOverall !== null);
  const improved = withBoth.filter((r) => r.postOverall! > r.initialOverall!).length;

  return (
    <article className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="muted">{u.school.name} · {yearLabel(g.schoolYear.startYear)}</p>
          <h1 className="h1">Gelako txostena · {groupName(g)}{kind ? ` · ${SKILL_LABEL[kind.skill]} (${LANGUAGE_LABEL[kind.language] ?? kind.language})` : ""}</h1>
          <p className="muted">Sortze-data: {new Date().toLocaleDateString("eu-ES")} · {rows.length} ikasle</p>
        </div>
        <PrintButton />
      </header>
      <KindPicker kinds={kinds} selected={kind} base={`/irakasle/txostenak/taldea/${g.id}`} />
      <LevelLegend />

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card space-y-3"><h2 className="h2">Hasierako proba (batez bestekoa)</h2><ScoreBars scores={avgI} dims={dims} /></div>
        <div className="card space-y-3"><h2 className="h2">Esku-hartzearen ondorengoa</h2><ScoreBars scores={avgP} dims={dims} /></div>
      </section>

      <section className="card space-y-2">
        <h2 className="h2">Laburpena</h2>
        <ul className="list-disc space-y-1 pl-6 text-sm">
          <li>Emaitza orokorra: hasieran <b>{overallScore(avgI) ?? "—"}%</b>{overallScore(avgP) !== null && <> → ondoren <b>{overallScore(avgP)}%</b></>}.</li>
          <li>Mailen banaketa: {distribution.map((d) => `${d.label} ${d.n}`).join(" · ")}.</li>
          <li>Errefortzua behar dute (&lt;{SUPPORT_THRESHOLD}%): <b>{support.length}</b> ikasle{support.length ? `: ${support.map((s) => s.label ?? s.code).join(", ")}` : ""}.</li>
          {withBoth.length > 0 && <li>Bi probak egin dituztenen artean, <b>{improved}/{withBoth.length}</b> ikaslek hobera egin dute.</li>}
        </ul>
      </section>

      <section className="card overflow-x-auto">
        <h2 className="h2 mb-2">Ikasleak</h2>
        <table className="table">
          <thead>
            <tr><th>Kodea</th>{dims.map((d) => <th key={d} className="text-center">{DIMENSION_LABEL[d]}</th>)}<th className="text-center">Orokorra</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.studentId}>
                <td><StudentName code={r.code} label={r.label} small /></td>
                {dims.map((d) => (
                  <td key={d} className="whitespace-nowrap text-center"><LevelBadge score={r.initial[d]} />{r.post[d] !== undefined && <> → <LevelBadge score={r.post[d]} /></>}</td>
                ))}
                <td className="whitespace-nowrap text-center"><LevelBadge score={r.initialOverall} />{r.postOverall !== null && <> → <LevelBadge score={r.postOverall} /></>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="text-xs text-stone-400">Dokumentu konfidentziala. Ikasle-kodeen eta izenen arteko lotura ikastetxean bakarrik gordetzen da.</p>
      <SkillComparison groupId={g.id} kinds={kinds} />
    </article>
  );
}
