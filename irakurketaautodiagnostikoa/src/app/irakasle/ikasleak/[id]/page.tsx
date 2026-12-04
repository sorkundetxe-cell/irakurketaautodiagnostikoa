import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { CredentialsForm } from "@/components/CredentialsForm";
import { StudentReport } from "@/components/StudentReport";
import { assertStudentAccess } from "@/lib/access";
import { audit, requireSchoolStaff } from "@/lib/auth";
import { resetPin, setStudentActive, updateStudentSettings } from "../../actions";

export default async function Page({ params }: { params: { id: string } }) {
  const u = await requireSchoolStaff();
  await assertStudentAccess(u, params.id);
  const st = await db.query.students.findFirst({ where: eq(schema.students.id, params.id) });
  if (!st) return null;
  await audit({ kind: "staff", id: u.id }, u.schoolId, "student.viewed", st.id);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="muted">Ikaslearen fitxa</p>
          <h1 className="h1">{st.label ? <>{st.label} <span className="font-mono text-base text-stone-500">{st.code}</span></> : <span className="font-mono">{st.code}</span>}</h1>
          {!st.active && <p className="alert-info mt-2">Ikasle hau ikastetxetik joan da{st.leftAt ? ` (${st.leftAt.toLocaleDateString("eu-ES")})` : ""}. Datuak gordeta daude.</p>}
        </div>
        <Link className="btn-secondary no-print" href={`/irakasle/txostenak/ikaslea/${st.id}`}>Txostena (inprimatu / PDF)</Link>
      </div>

      <StudentReport studentId={st.id} />

      <section className="card space-y-4 no-print">
        <h2 className="h2">Ezarpenak</h2>
        <form action={updateStudentSettings} className="flex flex-wrap items-center gap-6">
          <input type="hidden" name="studentId" value={st.id} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="largeText" defaultChecked={st.largeText} /> Letra handia eta irakurterraza</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="extraTime" defaultChecked={st.extraTime} /> Denbora gehigarria (NEE)</label>
          <button className="btn-secondary">Gorde</button>
        </form>
        <hr className="border-stone-200" />
        <div>
          <h3 className="font-semibold">PINa ahaztu du?</h3>
          <CredentialsForm action={resetPin} hidden={{ studentId: st.id }} label="Sortu PIN berria" schoolName={u.school.name} />
        </div>
        {u.role === "DIRECTOR" && (
          <>
            <hr className="border-stone-200" />
            <form action={setStudentActive} className="flex items-center gap-3">
              <input type="hidden" name="studentId" value={st.id} />
              {st.active ? (
                <button name="active" value="false" className="btn-danger">Ikastetxetik joan da (datuak gorde)</button>
              ) : (
                <button name="active" value="true" className="btn-secondary">Berriro aktibatu</button>
              )}
            </form>
          </>
        )}
      </section>
    </>
  );
}
