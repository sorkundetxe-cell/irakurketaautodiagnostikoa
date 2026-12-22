import Link from "next/link";
import { LANGUAGE_LABEL } from "@/lib/labels";
import { byStudent, groupSummary, type TestKind } from "@/lib/results";
import { SUPPORT_THRESHOLD } from "@/lib/scoring";
import { LevelBadge, StudentName } from "./ui";

/** Irakurmena vs entzumena (hizkuntza berean): arazoa ulermena ala irakurketa den bereizten laguntzeko. */
export function interpret(read: number | null, listen: number | null): string {
  if (read === null || listen === null) return "";
  const r = read >= SUPPORT_THRESHOLD;
  const l = listen >= SUPPORT_THRESHOLD;
  if (!r && l) return "Entzunda ulertzen du, irakurrita ez: irakurketa bera (deskodetzea, jarioa) landu.";
  if (!r && !l) return "Bietan zailtasunak: ulermena bera landu (ahozkoan ere), hiztegia eta aurre-ezagutzak.";
  if (r && !l) return "Irakurrita ulertzen du, entzunda ez: arreta, entzumena eta ahozko hizkuntza landu.";
  return "";
}

export async function SkillComparison({ groupId, kinds }: { groupId: string; kinds: TestKind[] }) {
  const langs = [...new Set(kinds.map((k) => k.language))].filter(
    (l) => kinds.some((k) => k.language === l && k.skill === "IRAKURMENA") && kinds.some((k) => k.language === l && k.skill === "ENTZUMENA"),
  );
  if (!langs.length) return null;
  const blocks = await Promise.all(
    langs.map(async (language) => {
      const [read, listen] = await Promise.all([
        groupSummary(groupId, { skill: "IRAKURMENA", language }),
        groupSummary(groupId, { skill: "ENTZUMENA", language }),
      ]);
      const lmap = new Map(listen.map((r) => [r.studentId, r.postOverall ?? r.initialOverall]));
      const rows = read
        .map((r) => ({ ...r, read: r.postOverall ?? r.initialOverall, listen: lmap.get(r.studentId) ?? null }))
        .filter((r) => r.read !== null || r.listen !== null)
        .sort(byStudent);
      return { language, rows };
    }),
  );
  return (
    <section className="card space-y-3">
      <h2 className="h2">Irakurmena eta entzumena</h2>
      <p className="muted">
        Ikasle bakoitzaren azken emaitza orokorra bi probetan. Entzunda ulertzen badu baina irakurrita ez, zailtasuna irakurketan bertan egon daiteke
        (deskodetzea, jarioa); bietan baxua bada, ulermenean. Orientagarria da: irakaslearen behaketarekin batera interpretatu.
      </p>
      {blocks.map(({ language, rows }) => (
        <div key={language} className="overflow-x-auto">
          {blocks.length > 1 && <h3 className="mb-1 font-semibold">{LANGUAGE_LABEL[language] ?? language}</h3>}
          <table className="table">
            <thead>
              <tr><th>Ikaslea</th><th className="text-center">Irakurmena</th><th className="text-center">Entzumena</th><th className="text-center">Aldea</th><th>Iradokizuna</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const diff = r.read !== null && r.listen !== null ? r.listen - r.read : null;
                return (
                  <tr key={r.studentId}>
                    <td className="whitespace-nowrap"><Link className="link" href={`/irakasle/ikasleak/${r.studentId}`}><StudentName code={r.code} label={r.label} /></Link></td>
                    <td className="text-center"><LevelBadge score={r.read} /></td>
                    <td className="text-center"><LevelBadge score={r.listen} /></td>
                    <td className="text-center tabular-nums">{diff === null ? "—" : `${diff > 0 ? "+" : ""}${diff}`}</td>
                    <td className="text-xs">{interpret(r.read, r.listen)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
