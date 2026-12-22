export const DIMENSIONS = [
  "LITERALA",
  "GLOBALA",
  "INFERENTZIALA",
  "KRITIKOA",
  "FONETIKA",
  "FONOLOGIA",
  "IZENDAPENA",
  "JARIOA",
] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export const DIMENSION_LABEL: Record<Dimension, string> = {
  LITERALA: "Informazioa hautatzea",
  GLOBALA: "Osotasuna ulertzea",
  INFERENTZIALA: "Ondorioztatzea",
  KRITIKOA: "Kritikoki baloratzea",
  FONETIKA: "Fonetika",
  FONOLOGIA: "Fonologia",
  IZENDAPENA: "Izendapena",
  JARIOA: "Jarioa",
};

/** Ikasleentzako azalpen laburrak (8-16 urte). */
export const DIMENSION_HELP: Record<Dimension, string> = {
  LITERALA: "Testuan esaten dena aurkitzea",
  GLOBALA: "Testuaren ideia nagusia eta osotasuna ulertzea",
  INFERENTZIALA: "Esaten ez dena ondorioztatzea (inferentziak)",
  KRITIKOA: "Testuari buruz iritzia ematea eta arrazoitzea",
  FONETIKA: "Hotsak eta letrak lotzea",
  FONOLOGIA: "Hitzen hotsak bereiztea",
  IZENDAPENA: "Hitzak azkar izendatzea",
  JARIOA: "Erraz eta abiadura egokian irakurtzea",
};

export const PHASE_LABEL = { INITIAL: "Hasierako proba", POST: "Esku-hartzearen ondorengoa" } as const;
export const ROLE_LABEL = { ADMIN: "Administratzailea", DIRECTOR: "Zuzendaritza", TEACHER: "Irakaslea" } as const;
export const SCHOOL_TYPE_LABEL = { LH: "Lehen Hezkuntza", DBH: "DBH", IPI: "Integratua (LH + DBH)" } as const;
export const MODE_LABEL = {
  INDIVIDUAL: "Banakakoa",
  SMALL_GROUP: "Talde txikia",
  WHOLE_CLASS: "Gela osoa",
} as const;
export const STATUS_LABEL = {
  IN_PROGRESS: "Egiten",
  SUBMITTED: "Zuzentzeko zain",
  GRADED: "Zuzenduta",
} as const;

export function groupName(g: { stage: string; grade: number; letter: string }): string {
  return `${g.stage}${g.grade}${g.letter}`;
}

export const STAGE_MAX_GRADE = { LH: 6, DBH: 4 } as const;

export const LANGUAGE_LABEL: Record<string, string> = { eu: "Euskara", es: "Gaztelania", en: "Ingelesa" };

export const SKILLS = ["IRAKURMENA", "ENTZUMENA"] as const;
export type Skill = (typeof SKILLS)[number];
export const SKILL_LABEL: Record<string, string> = { IRAKURMENA: "Irakurmena", ENTZUMENA: "Entzumena" };

/** Proba baten izena maila eta motarekin: «DBH1 · Azken partida (Entzumena)». */
export function testLabel(t: { title: string; stage?: string | null; grade?: number | null; skill?: string | null }) {
  const lvl = t.stage ? `${t.stage}${t.grade ?? ""} · ` : "";
  const sk = t.skill === "ENTZUMENA" ? " (Entzumena)" : "";
  return `${lvl}${t.title}${sk}`;
}
