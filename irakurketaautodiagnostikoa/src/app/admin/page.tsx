import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { SCHOOL_TYPE_LABEL } from "@/lib/labels";
import { setSchoolStatus } from "./actions";
import { BulkSchoolsForm, DirectorLinkButton } from "./BulkSchools";
import { DemoSchool } from "./DemoSchool";

// Demo-ikastetxea sortzeak segundo batzuk behar ditu
export const maxDuration = 60;

const STATUS = { PENDING: "Zain", ACTIVE: "Aktiboa", SUSPENDED: "Etenda" } as const;
const OWNERSHIP = { PUBLIKOA: "Publikoa", ITUNPEKOA: "Itunpekoa", PRIBATUA: "Pribatua" } as const;

export default async function AdminHome() {
  const schools = await db.query.schools.findMany({ orderBy: [desc(schema.schools.createdAt)], with: { staff: true } });
  const pending = schools.filter((s) => s.status === "PENDING");
  return (
    <>
      <h1 className="h1">Ikastetxeak ({schools.length})</h1>

      {pending.length > 0 && (
        <p className="alert-info">
          {pending.length} alta-eskaera onartzeko zain. Onartu aurretik, egiaztatu ikastetxearen kodea eta eskatzailearen helbidea instituzionala dela.
        </p>
      )}

      <section className="card space-y-3">
        <h2 className="h2">Demo-ikastetxea (probatzeko)</h2>
        <p className="muted">
          Ikastetxe fiktizio bat sortzen du datuekin: bi ikasturte (DBH1A → DBH2A), 16 ikasle, hasierako eta ondorengo probak, zuzentzeko zain
          dauden probak, esku-hartze bat eta proba-saio bat irekita. Zuzendaritza, irakasle eta ikasle gisa sartzeko sarbideak emango dizkizu.
        </p>
        <DemoSchool />
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Ikastetxeak multzoka sortu</h2>
        <p className="muted">
          Itsatsi zerrenda bat Excel-etik (zutabeak: <b>kodea, izena, herria, lurraldea, titularitatea</b>; aukeran 6. zutabea: LH/DBH/IPI). Mota
          izenaren siglatik ondorioztatzen da (HLHI, BHI, IPI, HLBHIP…). Ikastetxe bakoitzari zuzendaritzarako <b>alta-esteka</b> bat sortzen zaio
          (iraungitzerik gabe, erabilera bakarrekoa; esteka berri bat sortzean aurrekoa baliogabetzen da): zuzendariak bere izena, helbidea eta pasahitza jarriko ditu, eta gero irakasleak gonbidatuko ditu.
        </p>
        <BulkSchoolsForm />
      </section>

      <section className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Kodea</th><th>Izena</th><th>Mota</th><th>Zuzendaritza</th><th>Egoera</th><th></th></tr></thead>
          <tbody>
            {schools.map((s) => (
              <tr key={s.id}>
                <td className="font-mono">{s.code}</td>
                <td>{s.name}<div className="muted">{[s.municipality, s.territory, s.ownership ? OWNERSHIP[s.ownership] : null].filter(Boolean).join(" · ")}</div></td>
                <td>{SCHOOL_TYPE_LABEL[s.type]}</td>
                <td className="text-xs">
                  {s.staff.filter((u) => u.role === "DIRECTOR").map((u) => <div key={u.id}>{u.name} · {u.email}</div>)}
                  {s.staff.every((u) => u.role !== "DIRECTOR") && <span className="text-stone-400">Oraindik ez</span>}
                </td>
                <td>{STATUS[s.status]}</td>
                <td className="space-y-2 whitespace-nowrap">
                  <form action={setSchoolStatus} className="flex gap-2">
                    <input type="hidden" name="id" value={s.id} />
                    {s.status !== "ACTIVE" && <button name="status" value="ACTIVE" className="btn px-3 py-1.5">Onartu</button>}
                    {s.status === "ACTIVE" && <button name="status" value="SUSPENDED" className="btn-danger">Eten</button>}
                  </form>
                  <DirectorLinkButton schoolId={s.id} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
