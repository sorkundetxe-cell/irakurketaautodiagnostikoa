import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { Empty } from "@/components/ui";
import { SCHOOL_TYPE_LABEL } from "@/lib/labels";
import { setSchoolStatus } from "./actions";

const STATUS = { PENDING: "Zain", ACTIVE: "Aktiboa", SUSPENDED: "Etenda" } as const;

export default async function AdminHome() {
  const schools = await db.query.schools.findMany({ orderBy: [desc(schema.schools.createdAt)], with: { staff: true } });
  const pending = schools.filter((s) => s.status === "PENDING");
  return (
    <>
      <h1 className="h1">Ikastetxeak</h1>
      <section className="card space-y-3">
        <h2 className="h2">Onartzeko zain ({pending.length})</h2>
        <p className="muted">Onartu aurretik, egiaztatu ikastetxearen kodea eta eskatzailearen helbidea instituzionala dela (adib. ikastetxeari deituz).</p>
        {pending.length === 0 ? <Empty>Ez dago eskaerarik.</Empty> : null}
      </section>
      <section className="card overflow-x-auto">
        <table className="table">
          <thead><tr><th>Kodea</th><th>Izena</th><th>Mota</th><th>Zuzendaritza</th><th>Egoera</th><th></th></tr></thead>
          <tbody>
            {schools.map((s) => (
              <tr key={s.id}>
                <td className="font-mono">{s.code}</td>
                <td>{s.name}<div className="muted">{s.municipality}</div></td>
                <td>{SCHOOL_TYPE_LABEL[s.type]}</td>
                <td className="text-xs">{s.staff.filter((u) => u.role === "DIRECTOR").map((u) => <div key={u.id}>{u.name} · {u.email}</div>)}</td>
                <td>{STATUS[s.status]}</td>
                <td className="whitespace-nowrap">
                  <form action={setSchoolStatus} className="flex gap-2">
                    <input type="hidden" name="id" value={s.id} />
                    {s.status !== "ACTIVE" && <button name="status" value="ACTIVE" className="btn px-3 py-1.5">Onartu</button>}
                    {s.status === "ACTIVE" && <button name="status" value="SUSPENDED" className="btn-danger">Eten</button>}
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
