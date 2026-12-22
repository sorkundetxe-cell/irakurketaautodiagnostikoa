/**
 * Galdera irekien zuzenketa-proposamena (0-maxScore), irakasleek galdera BERARI emandako puntuazioetatik ikasita.
 *
 * Ez da kanpoko adimen artifizialik erabiltzen eta erantzunak ez dira plataformatik ateratzen:
 * erantzun berria aurretik zuzendutako erantzun antzekoenekin alderatzen da (hitzen antzekotasuna, TF-IDF + kosinua)
 * eta haien puntuazioen batez besteko haztatua proposatzen da (k auzokide hurbilenak).
 * Proba-egileen eredu-erantzunak (modelAnswers) ere adibide gisa erabiltzen dira hasieratik.
 * Irakasleak beti erabakitzen du; proposamena ez da inoiz automatikoki gordetzen.
 */

export type Example = { id?: string; text: string; score: number; weight?: number };
export type Suggestion = { score: number; confidence: "altua" | "ertaina" | "baxua"; basedOn: number; similarity: number };

const STOP = new Set(
  (
    // euskara
    "eta edo baina ere bere bera bat batzuk hau hori hura haiek honek horrek hark dira zen ziren da du dute zuen zuten izan egin dago dago " +
    "ez bai oso ezin behar nahi den dela zela dut duzu dugu zuten zion zien nire zure gure beren bezala gero orduan horregatik zeren " +
    "testuan testua testuko uste dut nire ustez " +
    // gaztelania
    "el la los las un una unos unas de del al y o pero que en con por para es son fue era muy no si se su sus lo le les me mi tu " +
    "como mas porque cuando donde este esta esto ese esa eso hay ha han texto creo"
  ).split(/\s+/),
);

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-zñ0-9]+/)
    .filter((t) => t.length >= 3 && !STOP.has(t))
    .map((t) => t.slice(0, 6)); // erro gordina: euskararen atzizkiak eta gaztelaniaren amaierak kentzeko
}

type Vec = Map<string, number>;

function vectorize(docs: string[][]): Vec[] {
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  const N = docs.length;
  return docs.map((d) => {
    const tf = new Map<string, number>();
    for (const t of d) tf.set(t, (tf.get(t) ?? 0) + 1);
    const v: Vec = new Map();
    let norm = 0;
    for (const [t, c] of tf) {
      const w = (1 + Math.log(c)) * Math.log(1 + N / (df.get(t) ?? 1));
      v.set(t, w);
      norm += w * w;
    }
    norm = Math.sqrt(norm) || 1;
    for (const [t, w] of v) v.set(t, w / norm);
    return v;
  });
}

function cosine(a: Vec, b: Vec): number {
  let s = 0;
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  for (const [t, w] of small) s += w * (big.get(t) ?? 0);
  return s;
}

const K = 7;
const MIN_EXAMPLES = 4;
const MIN_SIM = 0.12;

/** Erantzun bakoitzarentzat proposamena (edo null, ikasteko adibide nahikorik ez badago). */
export function suggestScores(targets: { id: string; text: string | null }[], examples: Example[], maxScore = 3): Map<string, Suggestion | null> {
  const out = new Map<string, Suggestion | null>();
  const ex = examples.filter((e) => e.text.trim());
  const exTok = ex.map((e) => tokens(e.text));
  const tTok = targets.map((t) => tokens(t.text ?? ""));
  const vecs = vectorize([...exTok, ...tTok]);
  const exVec = vecs.slice(0, ex.length);
  const tVec = vecs.slice(ex.length);

  targets.forEach((t, i) => {
    if (!(t.text ?? "").trim()) {
      out.set(t.id, { score: 0, confidence: "altua", basedOn: 0, similarity: 1 });
      return;
    }
    const available = ex.filter((e) => e.id !== t.id).length;
    if (available < MIN_EXAMPLES || tTok[i].length === 0) {
      out.set(t.id, null);
      return;
    }
    const sims = exVec
      .map((v, j) => ({ j, s: cosine(tVec[i], v) }))
      .filter((x) => x.s > 0 && ex[x.j].id !== t.id) // erantzuna bera ez da bere adibidea
      .sort((a, b) => b.s - a.s)
      .slice(0, K);
    if (!sims.length || sims[0].s < MIN_SIM) {
      out.set(t.id, null);
      return;
    }
    let wsum = 0;
    let acc = 0;
    for (const { j, s } of sims) {
      const w = s * s * (ex[j].weight ?? 1);
      wsum += w;
      acc += w * ex[j].score;
    }
    const mean = acc / wsum;
    let variance = 0;
    for (const { j, s } of sims) variance += ((s * s * (ex[j].weight ?? 1)) / wsum) * (ex[j].score - mean) ** 2;
    const sd = Math.sqrt(variance);
    const top = sims[0].s;
    const confidence: Suggestion["confidence"] =
      available >= 10 && top >= 0.35 && sd <= 0.6 ? "altua" : top >= 0.2 && sd <= 1 ? "ertaina" : "baxua";
    out.set(t.id, { score: Math.max(0, Math.min(maxScore, Math.round(mean))), confidence, basedOn: sims.length, similarity: Math.round(top * 100) / 100 });
  });
  return out;
}
