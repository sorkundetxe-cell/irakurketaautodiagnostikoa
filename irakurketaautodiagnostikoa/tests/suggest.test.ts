import { describe, expect, it } from "vitest";
import { suggestScores, tokens } from "../src/lib/gradeSuggest";

const ex = [
  { id: "a", text: "Bruno haserre zegoen partida galdu zutelako eta taldea utzi nahi zuen", score: 3 },
  { id: "b", text: "Brunok partida galdu zuen eta haserre zegoen", score: 2 },
  { id: "c", text: "Haserre zegoen", score: 1 },
  { id: "d", text: "Bideojokoa polita zen", score: 0 },
  { id: "e", text: "Futbolean jolasten zuten lagunekin", score: 0 },
];

describe("zuzenketa-proposamena", () => {
  it("tokenak: azentuak eta hitz hutsak kentzen ditu", () => {
    expect(tokens("Él estaba MUY enfadado")).toEqual(["estaba", "enfada"]);
  });
  it("erantzun hutsa → 0", () => {
    expect(suggestScores([{ id: "x", text: "  " }], ex).get("x")).toMatchObject({ score: 0 });
  });
  it("erantzun antzekoak → puntuazio antzekoa", () => {
    const s = suggestScores([{ id: "x", text: "Bruno oso haserre zegoen partida galdu zutelako, taldea utzi nahi zuen" }], ex).get("x");
    expect(s?.score).toBeGreaterThanOrEqual(2);
  });
  it("adibide gutxirekin ez du proposatzen", () => {
    expect(suggestScores([{ id: "x", text: "Bruno haserre" }], ex.slice(0, 2)).get("x")).toBeNull();
  });
  it("erantzuna ez da bere buruaren adibidea", () => {
    const s = suggestScores([{ id: "d", text: "Bideojokoa polita zen" }], ex).get("d");
    expect(!s || s.similarity < 1).toBe(true);
  });
});
