import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { LANGUAGE_LABEL } from "@/lib/labels";
import { importBundled, toggleTest } from "../actions";
import { BUNDLED_TESTS } from "@/data/probak";
import { testImportSchema } from "@/lib/testImport";
import { SKILL_LABEL } from "@/lib/labels";
import ImportForm from "./ImportForm";

export default async function Page() {
  const tests = await db.query.tests.findMany({ orderBy: [desc(schema.tests.createdAt)], with: { forms: { with: { questions: true } } } });
  const titles = new Set(tests.map((t) => t.title));
  const bundled = BUNDLED_TESTS.map((b) => {
    const p = testImportSchema.safeParse(b.data);
    return { file: b.file, ok: p.success, data: p.success ? p.data : null, error: p.success ? null : p.error.errors[0]?.message };
  });
  const pending = bundled.filter((b) => b.data && !titles.has(b.data.title));
  return (
    <>
      <h1 className="h1">Probak</h1>
      {bundled.length > 0 && (
        <section className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="h2">Prest dauden probak ({bundled.length})</h2>
            {pending.length > 0 && (
              <form action={importBundled}>
                <input type="hidden" name="file" value="*" />
                <button className="btn">Inportatu guztiak ({pending.length})</button>
              </form>
            )}
          </div>
          <p className="muted">Biltegian bihurtuta dauden probak. Inportatu ondoren, ikastetxe guztiek erabil ditzakete beren mailan.</p>
          <table className="table">
            <thead><tr><th>Proba</th><th>Mota</th><th>Galderak</th><th></th></tr></thead>
            <tbody>
              {bundled.map((b) => (
                <tr key={b.file}>
                  <td>{b.data ? `${b.data.stage}${b.data.grade ?? ""} · ${b.data.title}` : b.file}</td>
                  <td>{b.data ? `${SKILL_LABEL[b.data.skill]} · ${LANGUAGE_LABEL[b.data.language]}` : ""}</td>
                  <td>{b.data?.forms.A.questions.length ?? ""}</td>
                  <td>
                    {!b.ok ? (
                      <span className="text-xs text-rose-700">Errorea: {b.error}</span>
                    ) : titles.has(b.data!.title) ? (
                      <span className="text-xs text-emerald-700">✓ Inportatuta</span>
                    ) : (
                      <form action={importBundled}>
                        <input type="hidden" name="file" value={b.file} />
                        <button className="btn-secondary px-3 py-1 text-xs">Inportatu</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <section className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Izenburua</th><th>Etapa / maila</th><th>Galderak (A / B)</th><th>Hizkuntza</th><th>Mota</th><th>Egoera</th><th></th></tr></thead>
          <tbody>
            {tests.map((t) => (
              <tr key={t.id}>
                <td>{t.title}</td>
                <td>{t.stage}{t.grade ?? " (guztiak)"}</td>
                <td>{t.forms.map((f) => `${f.version}: ${f.questions.length}`).join(" · ")}</td>
                <td>{LANGUAGE_LABEL[t.language] ?? t.language}</td>
                <td>{SKILL_LABEL[t.skill] ?? t.skill}</td>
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
