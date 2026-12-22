import { DIMENSION_LABEL } from "@/lib/labels";
import { MIN_N, type TestStats } from "@/lib/itemAnalysis";

function Bar({ pct }: { pct: number | null }) {
  if (pct === null) return <span className="text-stone-400">—</span>;
  const color = pct >= 90 || pct <= 20 ? "bg-rose-500" : pct >= 75 || pct <= 35 ? "bg-amber-500" : "bg-emerald-600";
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 rounded bg-stone-200"><div className={`h-2 rounded ${color}`} style={{ width: `${pct}%` }} /></div>
      <span className="w-10 text-right tabular-nums">{pct}%</span>
    </div>
  );
}

/** Galderen analisia: asmatze-tasa, bereizmena, aukeren banaketa eta abisuak. */
export function ItemAnalysisView({ stats }: { stats: TestStats }) {
  return (
    <div className="space-y-6">
      {stats.forms.map((f) => (
        <section key={f.formId} className="card space-y-3">
          <h2 className="h2">{f.version} bertsioa <span className="text-sm font-normal text-stone-500">· {f.attempts} saiakera bidalita</span></h2>
          {f.attempts === 0 ? (
            <p className="muted">Bertsio honek ez du daturik oraindik.</p>
          ) : (
            <>
              {f.attempts < MIN_N && <p className="alert-info">Saiakera gutxi daude ({f.attempts}). Abisuak {MIN_N} erantzunetik aurrera agertzen dira; emaitzak orientagarriak dira.</p>}
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Ulermena</th>
                      <th>Galdera</th>
                      <th className="text-right">N</th>
                      <th>Asmatze-tasa</th>
                      <th className="text-right" title="Irakurle onenen (% 27) eta ahulenen (% 27) arteko aldea. 20tik gora: ona. 10etik behera: txarra.">Bereizmena</th>
                    </tr>
                  </thead>
                  <tbody>
                    {f.items.map((q, i) => (
                      <tr key={q.questionId} className={q.flags.length ? "bg-amber-50/70" : ""}>
                        <td className="align-top">{i + 1}</td>
                        <td className="align-top whitespace-nowrap text-xs">{DIMENSION_LABEL[q.dimension]}<div className="text-stone-400">{q.type === "OPEN" ? `Irekia (0-${q.maxScore})` : "Aukera anitza"}</div></td>
                        <td className="align-top">
                          <details>
                            <summary className="cursor-pointer">{q.prompt.length > 110 ? q.prompt.slice(0, 110) + "…" : q.prompt}</summary>
                            <div className="mt-2 space-y-1 text-xs">
                              {q.type === "SINGLE_CHOICE" ? (
                                <>
                                  {q.options.map((o) => (
                                    <div key={o.id} className={o.correct ? "font-semibold text-emerald-800" : ""}>
                                      {o.correct ? "✓" : "·"} {o.text} — <b>{o.count}</b>
                                    </div>
                                  ))}
                                  {q.blank > 0 && <div className="text-stone-500">Erantzun gabe: {q.blank}</div>}
                                </>
                              ) : (
                                <>
                                  <div>Puntuazioen banaketa: {q.openDist.map((c, s) => `${s}→${c}`).join(" · ")}</div>
                                  {q.pending > 0 && <div className="text-stone-500">Zuzentzeke: {q.pending}</div>}
                                  {q.blank > 0 && <div className="text-stone-500">Erantzun gabe: {q.blank}</div>}
                                </>
                              )}
                            </div>
                          </details>
                          {q.flags.map((fl) => <p key={fl} className="mt-1 text-xs font-medium text-amber-900">⚠ {fl}</p>)}
                        </td>
                        <td className="align-top text-right tabular-nums">{q.n}</td>
                        <td className="align-top"><Bar pct={q.pct} /></td>
                        <td className="align-top text-right tabular-nums">{q.discrimination ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      ))}
      <section className="card space-y-1 text-sm">
        <h2 className="h2">Nola irakurri</h2>
        <p><b>Asmatze-tasa</b>: aukera anitzekoetan, asmatu dutenen ehunekoa; irekietan, batez besteko puntuazioa (puntuazio maximoa = %100). Diagnostiko-proba batean %30-%85 artean egotea komeni da.</p>
        <p><b>Bereizmena</b>: irakurle onenen eta ahulenen arteko aldea galdera horretan (puntu-ehunekotan). 20tik gora ona da; 10etik behera, galderak ez du ondo neurtzen; negatiboa bada, ziurrenik gakoa okerra da.</p>
        <p>Klikatu galdera batean aukera bakoitza zenbat aldiz aukeratu den ikusteko. Inork aukeratzen ez duen distraktore batek ez du ezertarako balio.</p>
      </section>
    </div>
  );
}
