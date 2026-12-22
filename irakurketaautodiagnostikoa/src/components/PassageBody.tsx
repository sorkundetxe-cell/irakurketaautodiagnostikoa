/**
 * Testu baten gorputza: lerro arruntak, irudiak eta taulak.
 *  - Irudia: lerro bakar batean  [[irudia:/probak/karpeta/izena.png|deskribapena]]
 *    (zati bat baino gehiago komaz bereizita: goitik behera elkarren segidan erakusten dira, irudi bakar bat balira bezala)
 *  - Taula: « | » duten lerro jarraituak (lehenengoa goiburua)
 *  - Azpititulua: «## » hasierako lerroa
 */
export function PassageBody({ body, lang, className = "" }: { body: string; lang?: string; className?: string }) {
  const lines = body.split("\n");
  const blocks: ({ k: "text"; v: string[] } | { k: "img"; srcs: string[]; alt: string } | { k: "table"; rows: string[][] } | { k: "h"; v: string })[] = [];
  for (const line of lines) {
    const img = line.trim().match(/^\[\[irudia:([^|\]]+)(?:\|([^\]]*))?\]\]$/);
    const last = blocks[blocks.length - 1];
    if (img) blocks.push({ k: "img", srcs: img[1].split(",").map((x) => x.trim()).filter(Boolean), alt: (img[2] ?? "").trim() });
    else if (line.startsWith("## ")) blocks.push({ k: "h", v: line.slice(3) });
    else if (line.includes(" | ")) {
      const cells = line.split(" | ").map((c) => c.trim());
      if (last?.k === "table") last.rows.push(cells);
      else blocks.push({ k: "table", rows: [cells] });
    } else if (last?.k === "text") last.v.push(line);
    else blocks.push({ k: "text", v: [line] });
  }
  return (
    <div className={`reading-text space-y-3 ${className}`} lang={lang}>
      {blocks.map((b, i) =>
        b.k === "img" ? (
          <figure key={i} className="overflow-hidden rounded-lg border border-stone-200" role="img" aria-label={b.alt}>
            {b.srcs.map((src, j) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={j} src={src} alt={j === 0 ? b.alt : ""} className="block w-full" />
            ))}
          </figure>
        ) : b.k === "h" ? (
          <h3 key={i} className="font-semibold">{b.v}</h3>
        ) : b.k === "table" ? (
          <div key={i} className="overflow-x-auto">
            <table className="table text-sm">
              <thead><tr>{b.rows[0].map((c, j) => <th key={j}>{c}</th>)}</tr></thead>
              <tbody>{b.rows.slice(1).map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
        ) : (
          <div key={i} className="whitespace-pre-line">{b.v.join("\n").trim()}</div>
        ),
      )}
    </div>
  );
}
