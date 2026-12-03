import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { LANGUAGE_LABEL } from "@/lib/labels";
import { toggleTest } from "../actions";
import ImportForm from "./ImportForm";

export default async function Page() {
  const tests = await db.query.tests.findMany({ orderBy: [desc(schema.tests.createdAt)], with: { forms: { with: { questions: true } } } });
  return (
    <>
      <h1 className="h1">Probak</h1>
      <section className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Izenburua</th><th>Etapa / maila</th><th>Galderak (A / B)</th><th>Hizkuntza</th><th>Egoera</th><th></th></tr></thead>
          <tbody>
            {tests.map((t) => (
              <tr key={t.id}>
                <td>{t.title}</td>
                <td>{t.stage}{t.grade ?? " (guztiak)"}</td>
                <td>{t.forms.map((f) => `${f.version}: ${f.questions.length}`).join(" · ")}</td>
                <td>{LANGUAGE_LABEL[t.language] ?? t.language}</td>
                <td>{t.active ? "Aktiboa" : "Desaktibatuta"}</td>
                <td>
                  <form action={toggleTest}>
                    <input type="hidden" name="id" value={t.id} />
                    <button name="active" value={String(!t.active)} className="btn-secondary px-3 py-1.5">{t.active ? "Desaktibatu" : "Aktibatu"}</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card space-y-3">
        <h2 className="h2">Proba berria inportatu (JSON)</h2>
        <p className="muted">Proba bakoitzak bi bertsio baliokide ditu (A hasierakoan, B ondorengoan). Formatua: biltegiko <code>docs/proba-formatua.md</code>.</p>
        <ImportForm />
      </section>
    </>
  );
}
