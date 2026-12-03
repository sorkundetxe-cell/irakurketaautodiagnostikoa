/** Ikastetxe-zerrenda bat (Excel-etik kopiatua) aztertzen du. Lerro bakoitza:
 *  kodea ; izena ; herria ; lurraldea ; titularitatea ; [mota]
 *  Bereizlea: tabulazioa, ";" edo ",". Lehen lerroa goiburua bada, saltatu egiten da.
 */
export type SchoolRow = {
  code: string;
  name: string;
  municipality: string | null;
  territory: string | null;
  ownership: "PUBLIKOA" | "ITUNPEKOA" | "PRIBATUA" | null;
  type: "LH" | "DBH" | "IPI";
};

/** Kode ofizialak 6 digitukoak dira: hasierako zeroa galdu bada (10185), berreskuratu (010185). */
export function normalizeSchoolCode(raw: string): string {
  const c = raw.trim().toUpperCase().replace(/\s+/g, "");
  return /^\d{5}$/.test(c) ? `0${c}` : c;
}

/** Izenaren amaierako siglatik mota ondorioztatu (HLHI→LH, BHI→DBH, IPI/HLBHIP→IPI). */
export function inferSchoolType(name: string): "LH" | "DBH" | "IPI" | null {
  const n = name.toUpperCase();
  if (/\b(IPI|HLBHIP|HBLHIP|LBHIP|HLBHI)\b/.test(n)) return "IPI";
  if (/\b(BHIP|BHI)\b/.test(n)) return "DBH";
  if (/\b(HLHIP|HLHI|LHI|LHIP)\b/.test(n)) return "LH";
  return null;
}

function ownershipOf(v: string | undefined): SchoolRow["ownership"] {
  const s = (v ?? "").trim().toLowerCase();
  if (s.startsWith("pub")) return "PUBLIKOA";
  if (s.startsWith("itun") || s.startsWith("conc")) return "ITUNPEKOA";
  if (s.startsWith("pri")) return "PRIBATUA";
  return null;
}

export function parseSchoolList(text: string): { rows: SchoolRow[]; errors: string[] } {
  const rows: SchoolRow[] = [];
  const errors: string[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  lines.forEach((line, i) => {
    const sep = line.includes("\t") ? "\t" : line.includes(";") ? ";" : ",";
    const cols = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));
    if (i === 0 && /kode|code/i.test(cols[0] ?? "")) return; // goiburua
    const [codeRaw, name, municipality, territory, own, typeRaw] = cols;
    if (!codeRaw || !name) {
      errors.push(`${i + 1}. lerroa: kodea eta izena behar dira.`);
      return;
    }
    const code = normalizeSchoolCode(codeRaw);
    if (!/^[0-9A-Z]{4,12}$/.test(code)) {
      errors.push(`${i + 1}. lerroa: kode okerra (${codeRaw}).`);
      return;
    }
    const t = (typeRaw ?? "").toUpperCase();
    const type = (["LH", "DBH", "IPI"].includes(t) ? t : inferSchoolType(name)) as SchoolRow["type"] | null;
    if (!type) {
      errors.push(`${i + 1}. lerroa (${name}): ezin da mota ondorioztatu; gehitu 6. zutabean LH, DBH edo IPI.`);
      return;
    }
    rows.push({
      code,
      name,
      municipality: municipality || null,
      territory: territory || null,
      ownership: ownershipOf(own),
      type,
    });
  });
  return { rows, errors };
}
