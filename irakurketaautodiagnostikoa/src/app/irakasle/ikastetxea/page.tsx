import Link from "next/link";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { InviteForm } from "@/components/InviteForm";
import { requireSchoolStaff } from "@/lib/auth";
import { ROLE_LABEL, SCHOOL_TYPE_LABEL } from "@/lib/labels";
import { currentStartYear, listSchoolYears, yearLabel } from "@/lib/schoolYear";
import { createInvitation, createSchoolYear, setShowStudentResults, setStaffActive } from "../actions";

export default async function Page() {
  const u = await requireSchoolStaff(["DIRECTOR"]);
  const years = await listSchoolYears(u.schoolId);
  const cur = currentStartYear();
  const have = new Set(years.map((y) => y.startYear));
  const creatable = [cur + 1, cur - 1, cur - 2, cur - 3].filter((y) => !have.has(y));
  const staff = await db.query.staffUsers.findMany({ where: and(eq(schema.staffUsers.schoolId, u.schoolId), isNull(schema.staffUsers.deletedAt)) });
  const invites = await db.query.invitations.findMany({
    where: and(eq(schema.invitations.schoolId, u.schoolId), isNull(schema.invitations.usedAt)),
    orderBy: [desc(schema.invitations.createdAt)],
  });
  const logs = await db.query.auditLogs.findMany({
    where: eq(schema.auditLogs.schoolId, u.schoolId),
    orderBy: [desc(schema.auditLogs.createdAt)],
    limit: 40,
  });
  const names = new Map(staff.map((s) => [s.id, s.name]));

  const schoolRow = await db.query.schools.findFirst({ where: eq(schema.schools.id, u.schoolId) });
  const showResults = schoolRow?.showStudentResults ?? false;
  return (
    <>
      <div>
        <h1 className="h1">{u.school.name}</h1>
        <p className="muted">Kodea {u.school.code} · {SCHOOL_TYPE_LABEL[u.school.type]}</p>
      </div>

      <section className="card space-y-3">
        <h2 className="h2">Ikasturteak</h2>
        <div className="flex flex-wrap gap-2">
          {years.map((y) => (
            <span key={y.id} className={`rounded-full px-3 py-1 text-sm ${y.isCurrent ? "bg-brand-500 text-white" : "bg-stone-100"}`}>
              {y.label}{y.isCurrent ? " (unekoa)" : ""}
            </span>
          ))}
        </div>
        <p className="muted">Uneko ikasturtea automatikoki kalkulatzen da (irailaren 1ean aldatzen da). Aurreko ikasturteetako datuak sartzeko edo hurrengoa prestatzeko:</p>
        <div className="flex flex-wrap gap-2">
          {creatable.map((y) => (
            <form key={y} action={createSchoolYear}>
              <input type="hidden" name="startYear" value={y} />
              <button className="btn-secondary">+ {yearLabel(y)}</button>
            </form>
          ))}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">Ikasleek beren emaitzak ikustea</h2>
        <p className="muted">
          Aktibatuta badago, ikasleek beren emaitzak (ulermen mota bakoitzeko ehunekoa eta maila) ikusten dituzte plataforman sartzen direnean, irakasleak zuzendu
          ondoren. Desaktibatuta, proba egin eta bidali bakarrik egiten dute; emaitzak irakasleek eta zuzendaritzak ikusten dituzte, eta irakasleak eman
          diezaieke feedbacka gelan.
        </p>
        <form action={setShowStudentResults} className="flex flex-wrap items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${showResults ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-700"}`}>
            {showResults ? "Aktibatuta: ikasleek emaitzak ikusten dituzte" : "Desaktibatuta: ikasleek ez dituzte emaitzak ikusten"}
          </span>
          <input type="hidden" name="show" value={showResults ? "0" : "1"} />
          <button className="btn-secondary">{showResults ? "Desaktibatu" : "Aktibatu"}</button>
        </form>
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="h2">Ikasleak ikasturte berrira pasatu</h2>
          <p className="muted">Aurreko ikasturteko taldeak hurrengo mailara igo (LH6 → DBH1 barne), errepikatzaileak eta ikastetxetik joandakoak markatuz.</p>
        </div>
        <Link href="/irakasle/ikastetxea/igoera" className="btn">Mailaz igotzea</Link>
      </section>

      <section className="card space-y-4">
        <h2 className="h2">Irakasleak eta zuzendaritza</h2>
        <table className="table">
          <thead><tr><th>Izena</th><th>Helbidea</th><th>Rola</th><th>Egoera</th><th></th></tr></thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td><td>{s.email}</td><td>{ROLE_LABEL[s.role]}</td><td>{s.active ? "Aktiboa" : "Desaktibatuta"}</td>
                <td>
                  {s.id !== u.id && (
                    <form action={setStaffActive}>
                      <input type="hidden" name="staffUserId" value={s.id} />
                      {s.active ? <button name="active" value="false" className="btn-danger">Desaktibatu</button> : <button name="active" value="true" className="btn-secondary px-3 py-1.5">Aktibatu</button>}
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3 className="font-semibold">Gonbidatu irakasle bat</h3>
        <InviteForm action={createInvitation} />
        {invites.length > 0 && (
          <p className="muted">Zain dauden gonbidapenak: {invites.map((i) => `${i.email ?? "helbiderik gabe"} (${i.expiresAt < new Date() ? "iraungita" : "zain"})`).join(", ")}</p>
        )}
      </section>

      <section className="card space-y-2">
        <h2 className="h2">Jarduera-erregistroa (azken 40)</h2>
        <p className="muted">Nork ikusi, deskargatu edo aldatu dituen datuak.</p>
        <div className="max-h-80 overflow-y-auto">
          <table className="table text-xs">
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap">{l.createdAt.toLocaleString("eu-ES")}</td>
                  <td>{l.actorType === "STAFF" ? names.get(l.actorId ?? "") ?? "—" : l.actorType === "STUDENT" ? "Ikaslea" : "Sistema"}</td>
                  <td className="font-mono">{l.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
