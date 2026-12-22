import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionForm } from "@/components/ActionForm";
import { CredentialsForm } from "@/components/CredentialsForm";
import { Empty, LevelBadge, LevelLegend, StudentName } from "@/components/ui";
import { pinKeyConfigured } from "@/lib/pinCrypto";
import { assertGroupAccess } from "@/lib/access";
import { requireSchoolStaff } from "@/lib/auth";
import { DIMENSION_LABEL, groupName, type Dimension } from "@/lib/labels";
import { averageScores, groupSummary, groupTestKinds, kindKey, parseKind } from "@/lib/results";
import { KindPicker } from "@/components/KindPicker";
import { SkillComparison } from "@/components/SkillComparison";
import { overallScore, SUPPORT_THRESHOLD } from "@/lib/scoring";
import { yearLabel } from "@/lib/schoolYear";
import { addStudents, assignTeacher, enrollExisting } from "../../actions";

const LH_DIMS: Dimension[] = ["FONETIKA", "FONOLOGIA", "IZENDAPENA", "JARIOA", "LITERALA", "GLOBALA", "INFERENTZIALA", "KRITIKOA"];
const DBH_DIMS: Dimension[] = ["LITERALA", "GLOBALA", "INFERENTZIALA", "KRITIKOA"];

export default async function Page({ params, searchParams }: { params: { id: string }; searchParams: { mota?: string } }) {
  const u = await requireSchoolStaff();
  await assertGroupAccess(u, params.id);
  const g = await db.query.groups.findFirst({
    where: eq(schema.groups.id, params.id),
    with: { schoolYear: true, assignments: { with: { staffUser: true } } },
  });
  if (!g) return null;
  const kinds = await groupTestKinds(g.id);
  const wanted = parseKind(searchParams.mota);
  const kind = kinds.find((k) => wanted && kindKey(k) === kindKey(wanted)) ?? kinds[0];
  const rows = await groupSummary(g.id, kind);
  const used = new Set<Dimension>();
  rows.forEach((r) => [...Object.keys(r.initial), ...Object.keys(r.post)].forEach((d) => used.add(d as Dimension)));
  const dims = (g.stage === "LH" ? LH_DIMS : DBH_DIMS).filter((d) => used.has(d) || DBH_DIMS.includes(d));
  const avgI = averageScores(rows.map((r) => r.initial));
  const avgP = averageScores(rows.map((r) => r.post));
  const teachers =
    u.role === "DIRECTOR"
      ? await db.query.staffUsers.findMany({
          where: and(eq(schema.staffUsers.schoolId, u.schoolId), eq(schema.staffUsers.active, true), isNull(schema.staffUsers.deletedAt)),
        })
      : [];
  const assigned = new Set(g.assignments.map((a) => a.staffUserId));
  const name = groupName(g);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/irakasle/taldeak?ikasturtea=${g.schoolYear.startYear}`} className="link text-sm">← Taldeak</Link>
          <h1 className="h1">{name} <span className="text-base font-normal text-stone-500">· {yearLabel(g.schoolYear.startYear)}</span></h1>
        </div>
        <div className="flex gap-2 no-print">
          <Link className="btn-secondary" href={`/irakasle/taldeak/${g.id}/kodeak`}>Kodeak eta etiketak{u.role === "DIRECTOR" ? " · PINak" : ""}</Link>
          <Link className="btn-secondary" href={`/irakasle/txostenak/taldea/${g.id}${kind ? `?mota=${kindKey(kind)}` : ""}`}>Gelako txostena</Link>
          <a className="btn-secondary" href={`/api/esportatu?taldea=${g.id}`}>CSV</a>
        </div>
      </div>

      <section className="card space-y-3">
        <h2 className="h2">Gelaren argazkia</h2>
        <KindPicker kinds={kinds} selected={kind} base={`/irakasle/taldeak/${g.id}`} />
        <LevelLegend />
        <p className="muted">“hasier. → ond.”: hasierako proba (A) → esku-hartzearen ondorengoa (B). Ondorengo batez bestekoa proba hori egin dutenena da.</p>
        {rows.length === 0 ? (
          <Empty>Talde honetan ez dago ikaslerik. Gehitu ikasleak behean.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Ikaslea</th>
                  {dims.map((d) => <th key={d} className="text-center">{DIMENSION_LABEL[d]}<div className="text-[10px] font-normal">hasier. → ond.</div></th>)}
                  <th className="text-center">Orokorra</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const last = r.postOverall ?? r.initialOverall;
                  const needs = last !== null && last < SUPPORT_THRESHOLD;
                  return (
                    <tr key={r.studentId} className={needs ? "bg-rose-50/60" : ""}>
                      <td className="whitespace-nowrap">
                        <Link className="link" href={`/irakasle/ikasleak/${r.studentId}`}><StudentName code={r.code} label={r.label} /></Link>
                        {!r.active && <span className="ml-1 text-xs text-stone-400">(joanda)</span>}
                      </td>
                      {dims.map((d) => (
                        <td key={d} className="whitespace-nowrap text-center">
                          <LevelBadge score={r.initial[d]} /> {r.post[d] !== undefined && <>→ <LevelBadge score={r.post[d]} /></>}
                        </td>
                      ))}
                      <td className="whitespace-nowrap text-center">
                        <LevelBadge score={r.initialOverall} /> {r.postOverall !== null && <>→ <LevelBadge score={r.postOverall} /></>}
                      </td>
                      <td>{needs && <span className="text-xs font-semibold text-rose-700">Errefortzua</span>}</td>
                    </tr>
                  );
                })}
                <tr className="bg-stone-50 font-semibold">
                  <td>Batez bestekoa</td>
                  {dims.map((d) => (
                    <td key={d} className="whitespace-nowrap text-center">
                      <LevelBadge score={avgI[d]} /> {avgP[d] !== undefined && <>→ <LevelBadge score={avgP[d]} /></>}
                    </td>
                  ))}
                  <td className="text-center">
                    <LevelBadge score={overallScore(avgI)} /> {overallScore(avgP) !== null && <>→ <LevelBadge score={overallScore(avgP)} /></>}
                  </td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      <SkillComparison groupId={g.id} kinds={kinds} />

      <section className="card space-y-4">
        <h2 className="h2">Ikasleak gehitu</h2>
        <p className="muted">Ikasle berri bakoitzak kode iraunkor bat jasotzen du (LH1etik DBH4ra bera) eta 6 digituko PIN bat.</p>
        <CredentialsForm action={addStudents} hidden={{ groupId: g.id }} withCount label="Sortu ikasle berriak" schoolName={u.school.name} groupLabel={name} pinsStored={pinKeyConfigured()} />
        <p className="muted">Sortu ondoren, <Link className="link" href={`/irakasle/taldeak/${g.id}/kodeak`}>Kodeak eta etiketak</Link> orrian ikasle bakoitzari etiketa bat jar diezaiokezu (adib. inizialak: J.H.U.), irakasleek errazago identifikatzeko.</p>
        <hr className="border-stone-200" />
        <ActionForm action={enrollExisting} submitLabel="Matrikulatu" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="groupId" value={g.id} />
          <div>
            <label className="label" htmlFor="code">Ikastetxeko ikasle bat (kodea)</label>
            <input id="code" name="code" className="input w-56 font-mono uppercase" placeholder={`${u.school.code}-XXXXX`} />
          </div>
        </ActionForm>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Irakasleak</h2>
        <ul className="space-y-2">
          {g.assignments.map((a) => (
            <li key={a.id} className="flex items-center gap-3">
              <span>{a.staffUser.name}</span>
              {u.role === "DIRECTOR" && (
                <form action={assignTeacher}>
                  <input type="hidden" name="groupId" value={g.id} />
                  <input type="hidden" name="staffUserId" value={a.staffUserId} />
                  <button name="op" value="remove" className="btn-danger">Kendu</button>
                </form>
              )}
            </li>
          ))}
          {g.assignments.length === 0 && <li className="muted">Ez dago irakaslerik esleituta.</li>}
        </ul>
        {u.role === "DIRECTOR" && (
          <form action={assignTeacher} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="groupId" value={g.id} />
            <input type="hidden" name="op" value="add" />
            <select name="staffUserId" className="input w-64">
              {teachers.filter((t) => !assigned.has(t.id)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <button className="btn-secondary">Esleitu</button>
          </form>
        )}
      </section>
    </>
  );
}
