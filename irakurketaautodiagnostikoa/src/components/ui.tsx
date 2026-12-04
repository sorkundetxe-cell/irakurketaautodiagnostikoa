import { DIMENSION_HELP, DIMENSION_LABEL, type Dimension } from "@/lib/labels";
import { levelFor, SUPPORT_THRESHOLD } from "@/lib/scoring";

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <svg width={small ? 28 : 40} height={small ? 28 : 40} viewBox="0 0 40 40" aria-hidden>
        <rect x="2" y="6" width="36" height="28" rx="4" fill="#f9e8d6" />
        <path d="M20 10v20M8 12h9M8 17h9M8 22h9M23 12h9M23 17h9M23 22h6" stroke="#c2620f" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className={`font-bold text-brand-700 ${small ? "text-sm" : "text-lg"}`}>Irakurketa Autodiagnostikoa</span>
    </div>
  );
}

export function LevelBadge({ score }: { score: number | null | undefined }) {
  const l = levelFor(score);
  if (!l) return <span className="text-stone-400">—</span>;
  return (
    <span className={`inline-flex min-w-[3.5rem] justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${l.color}`} title={l.label}>
      {score}%
    </span>
  );
}

export function LevelLegend() {
  return (
    <p className="muted">
      Mailak: <span className="font-medium text-rose-700">Hasierakoa</span> (&lt;40) ·{" "}
      <span className="font-medium text-amber-700">Garatzen</span> (40-59) · <span className="font-medium text-sky-700">Lortua</span> (60-79) ·{" "}
      <span className="font-medium text-emerald-700">Bikaina</span> (≥80). Errefortzua: &lt;{SUPPORT_THRESHOLD}%.
    </p>
  );
}

export function ScoreBars({ scores, dims }: { scores: Partial<Record<Dimension, number>>; dims?: Dimension[] }) {
  const list = (dims ?? (Object.keys(scores) as Dimension[])).filter((d) => scores[d] !== undefined);
  if (!list.length) return <p className="muted">Oraindik ez dago emaitzarik.</p>;
  return (
    <ul className="space-y-3">
      {list.map((d) => {
        const v = scores[d]!;
        const l = levelFor(v)!;
        return (
          <li key={d}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">
                {DIMENSION_LABEL[d]} <span className="font-normal text-stone-500">— {DIMENSION_HELP[d]}</span>
              </span>
              <span className="font-semibold">{v}% · {l.label}</span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-stone-100" role="img" aria-label={`${DIMENSION_LABEL[d]}: ${v}%`}>
              <div className="h-full rounded-full bg-brand-500" style={{ width: `${v}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Ibilbide-grafikoa (SVG sinplea): puntu bakoitza saiakera bat. */
export function TrendChart({ points }: { points: { label: string; value: number | null }[] }) {
  const pts = points.filter((p) => p.value !== null) as { label: string; value: number }[];
  if (pts.length < 2) return <p className="muted">Gutxienez bi proba zuzendu behar dira eboluzioa ikusteko.</p>;
  const W = 640, H = 220, P = 36;
  const X0 = P + 24; // ardatzeko etiketekin ez nahasteko
  const x = (i: number) => X0 + (i * (W - X0 - P)) / (pts.length - 1);
  const y = (v: number) => H - P - (v / 100) * (H - 2 * P);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Emaitza orokorraren eboluzioa">
      {[0, 40, 60, 80, 100].map((g) => (
        <g key={g}>
          <line x1={P} x2={W - P} y1={y(g)} y2={y(g)} stroke="#e7e5e4" />
          <text x={P - 6} y={y(g) + 4} fontSize="11" textAnchor="end" fill="#78716c">{g}</text>
        </g>
      ))}
      <path d={d} fill="none" stroke="#c2620f" strokeWidth="2.5" />
      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.value)} r="4.5" fill="#c2620f" />
          <text x={x(i)} y={y(p.value) - 10} fontSize="11" textAnchor="middle" fill="#44403c">{p.value}</text>
          <text x={x(i)} y={H - 10} fontSize="10" textAnchor="middle" fill="#78716c">{p.label}</text>
        </g>
      ))}
    </svg>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">{children}</div>;
}

/** Ikaslearen identifikazioa: ikastetxeak jarritako etiketa (badago) eta kode iraunkorra. */
export function StudentName({ code, label, small = false }: { code: string; label?: string | null; small?: boolean }) {
  if (!label) return <span className="font-mono">{code}</span>;
  return (
    <span className="whitespace-nowrap">
      <b className="font-semibold">{label}</b> <span className={`font-mono text-stone-500 ${small ? "text-[10px]" : "text-xs"}`}>{code}</span>
    </span>
  );
}
