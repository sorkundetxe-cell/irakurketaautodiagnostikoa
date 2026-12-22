import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { isWeakPin, generatePin, studentCode } from "@/lib/codes";
import { currentStartYear, yearLabel } from "@/lib/schoolYear";
import { dimensionScores, levelFor, overallScore } from "@/lib/scoring";
import { testImportSchema } from "@/lib/testImport";

describe("ikasturteak", () => {
  it("irailaren 1ean aldatzen da", () => {
    expect(currentStartYear(new Date(2026, 11, 2))).toBe(2026); // 2026-12-02 → 2026-27
    expect(currentStartYear(new Date(2026, 7, 31))).toBe(2025); // abuztuaren 31 → 2025-26
    expect(currentStartYear(new Date(2026, 8, 1))).toBe(2026);
  });
  it("etiketak", () => {
    expect(yearLabel(2025)).toBe("2025-26");
    expect(yearLabel(2099)).toBe("2099-00");
  });
});

describe("kodeak eta PINak", () => {
  it("PIN ahulak baztertzen ditu", () => {
    for (const p of ["123456", "000000", "654321", "111111", "1234", "12345a", "121212"]) expect(isWeakPin(p)).toBe(true);
    expect(isWeakPin("482915")).toBe(false);
  });
  it("PIN sortuak sendoak dira", () => {
    for (let i = 0; i < 200; i++) expect(isWeakPin(generatePin())).toBe(false);
  });
  it("ikasle-kodeak ez du mailarik", () => {
    expect(studentCode("010185")).toMatch(/^010185-[2-9A-HJ-NP-Z]{5}$/);
  });
});

describe("puntuazioa", () => {
  it("aukera anitzekoak eta irekiak konbinatzen ditu", () => {
    const s = dimensionScores([
      { dimension: "LITERALA", type: "SINGLE_CHOICE", autoScore: 1, teacherScore: null },
      { dimension: "LITERALA", type: "SINGLE_CHOICE", autoScore: 0, teacherScore: null },
      { dimension: "INFERENTZIALA", type: "OPEN", autoScore: null, teacherScore: 3 },
      { dimension: "INFERENTZIALA", type: "OPEN", autoScore: null, teacherScore: 0 },
      { dimension: "KRITIKOA", type: "OPEN", autoScore: null, teacherScore: null }, // zuzendu gabe: ez da kontatzen
    ]);
    expect(s).toEqual({ LITERALA: 50, INFERENTZIALA: 50 });
    expect(overallScore(s)).toBe(50);
  });
  it("mailak", () => {
    expect(levelFor(39)?.key).toBe("HASIERAKOA");
    expect(levelFor(40)?.key).toBe("GARATZEN");
    expect(levelFor(60)?.key).toBe("LORTUA");
    expect(levelFor(80)?.key).toBe("BIKAINA");
    expect(levelFor(null)).toBeNull();
  });
});

describe("proba-formatua", () => {
  for (const f of ["examples/proba-dbh-adibidea.json", "examples/proba-lh-adibidea.json"])
    it(`${f} baliozkoa da`, () => {
      const r = testImportSchema.safeParse(JSON.parse(readFileSync(f, "utf8")));
      expect(r.success).toBe(true);
    });
  it("erantzun zuzen okerra detektatzen du", () => {
    const t = JSON.parse(readFileSync("examples/proba-lh-adibidea.json", "utf8"));
    t.forms.A.questions[0].correctOptionId = "z";
    expect(testImportSchema.safeParse(t).success).toBe(false);
  });
});

describe("benetako probak (probak/)", () => {
  for (const f of ["probak/azken-partida-eu.json", "probak/cuaderno-taquilla-27-es.json", "probak/lost-dog-beach-en.json"])
    it(`${f} baliozkoa da (B bertsiorik gabe)`, () => {
      const r = testImportSchema.safeParse(JSON.parse(readFileSync(f, "utf8")));
      if (!r.success) console.error(r.error.errors);
      expect(r.success).toBe(true);
    });
});

import { inferSchoolType, normalizeSchoolCode, parseSchoolList } from "@/lib/schoolImport";
describe("ikastetxe-zerrenda", () => {
  it("kodeak normalizatzen ditu", () => {
    expect(normalizeSchoolCode("10185")).toBe("010185");
    expect(normalizeSchoolCode("012540")).toBe("012540");
  });
  it("mota ondorioztatzen du", () => {
    expect(inferSchoolType("CEIP Abetxuko Ikastola HLHI")).toBe("LH");
    expect(inferSchoolType("IES Salburua BHI")).toBe("DBH");
    expect(inferSchoolType("CPI Sansomendi IPI")).toBe("IPI");
    expect(inferSchoolType("CPEIPS San José HLBHIP")).toBe("IPI");
    expect(inferSchoolType("CPES Otxarkoaga BHIP")).toBe("DBH");
    expect(inferSchoolType("CEIP Arriagako Haritza HLHI (Padre Orbiso)")).toBe("LH");
  });
  it("zerrenda aztertzen du", () => {
    const r = parseSchoolList("Kodea\tIzena\tHerria\tLurraldea\tTitularitatea\n10514\tIES Salburua BHI\tGasteiz\tARABA\tPublikoa\n012540\tCPEIPS San José HLBHIP\tDonostia\tGIPUZKOA\tItunpekoa");
    expect(r.errors).toEqual([]);
    expect(r.rows.map((x) => [x.code, x.type, x.ownership])).toEqual([["010514", "DBH", "PUBLIKOA"], ["012540", "IPI", "ITUNPEKOA"]]);
  });
});

describe("galdera irekiak 0/1", () => {
  it("maxScore 1: 1 puntu = %100", () => {
    const s = dimensionScores([
      { dimension: "KRITIKOA", type: "OPEN", autoScore: null, teacherScore: 1, maxScore: 1 },
      { dimension: "KRITIKOA", type: "OPEN", autoScore: null, teacherScore: 0, maxScore: 1 },
    ]);
    expect(s.KRITIKOA).toBe(50);
  });
});
