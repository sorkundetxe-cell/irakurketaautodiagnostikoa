import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { ActionForm } from "@/components/ActionForm";
import { PrintButton } from "@/components/PrintButton";
import { assertGroupAccess } from "@/lib/access";
import { audit, requireSchoolStaff } from "@/lib/auth";
import { groupName } from "@/lib/labels";
import { decryptPin, pinKeyConfigured } from "@/lib/pinCrypto";
import { byStudent } from "@/lib/results";
import { yearLabel } from "@/lib/schoolYear";
import { regenerateGroupPins, saveLabels } from "../../../actions";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: { id: string } }) {
  const u = await requireSchoolStaff();
  await assertGroupAccess(u, params.id);
  const g = await db.query.groups.findFirst({ where: eq(schema.groups.id, params.id), with: { schoolYear: true } });
  if (!g) return null;
  const isDirector = u.role === "DIRECTOR";
  const rows = (
    await db
      .select({ id: schema.students.id, code: schema.students.code, label: schema.students.label, pinEnc: schema.students.pinEnc, active: schema.students.active })
      .from(schema.enrollments)
      .innerJoin(schema.students, eq(schema.students.id, schema.enrollments.studentId))
      .where(and(eq(schema.enrollments.groupId, g.id), eq(schema.students.schoolId, u.schoolId), isNull(schema.students.deletedAt)))
  ).sort(byStudent);
  const keyOk = pinKeyConfigured();
  const pins = new Map(rows.map((r) => [r.id, isDirector ? decryptPin(r.pinEnc) : null]));
  const missing = rows.filter((r) => !pins.get(r.id)).length;
  if (isDirector && rows.length) await audit({ kind: "staff", id: u.id }, u.schoolId, "students.pins.viewed", g.id);
  const name = groupName(g);

  return (
    <>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/irakasle/taldeak/${g.id}`} className="link text-sm">← {name}</Link>
          <h1 className="h1">Kodeak eta etiketak{isDirector ? " · PINak" : ""} <span className="text-base font-normal text-stone-500">· {name} · {yearLabel(g.schoolYear.startYear)}</span></h1>
        </div>
        {isDirector && rows.length > 0 && (
          <div className="flex gap-2">
            <PrintButton label="Inprimatu txartelak" />
            <a className="btn-secondary" href={`/api/kodeak?taldea=${g.id}`}>Deskargatu (CSV)</a>
          </div>
        )}
      </div>

      <section className="card space-y-3 no-print">
        <p className="muted">
          <b>Etiketa</b> aukerakoa da eta irakasleek ikasleak errazago identifikatzeko balio du (gelako zerrendan, txostenetan eta CSVan agertzen da).
          Gomendioa: <b>inizialak</b> (J.H.U.) edo zerrendako zenbakia; <b>ez idatzi izen-abizen osoak</b>. Gehienez 20 karaktere. Ikasleak sartzeko kodea ez da aldatzen.
        </p>
        {rows.length === 0 ? (
          <p className="muted">Talde honetan ez dago ikaslerik.</p>
        ) : (
          <ActionForm action={saveLabels} submitLabel="Gorde etiketak" resetOnOk={false}>
            <input type="hidden" name="groupId" value={g.id} />
            <table className="table">
              <thead>
                <tr>
                  <th>Kodea (sartzeko)</th>
                  <th>Etiketa</th>
                  {isDirector && <th>PINa</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="font-mono">{r.code}{!r.active && <span className="ml-1 text-xs text-stone-400">(joanda)</span>}</td>
                    <td>
                      <input name={`label_${r.id}`} defaultValue={r.label ?? ""} maxLength={20} className="input w-48" placeholder="adib. J.H.U." aria-label={`${r.code} etiketa`} />
                    </td>
                    {isDirector && <td className="font-mono tracking-widest">{pins.get(r.id) ?? <span className="text-xs tracking-normal text-stone-400">ez dago gordeta</span>}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </ActionForm>
        )}
      </section>

      {isDirector && rows.length > 0 && (
        <section className="card space-y-3 no-print">
          <h2 className="h2">PINak</h2>
          {!keyOk ? (
            <p className="alert-error">PINak gordetzeko zerbitzariak PIN_KEY ezarpena behar du. Jarri harremanetan plataformaren arduradunarekin.</p>
          ) : (
            <>
              <p className="muted">
                {missing > 0
                  ? `Funtzio hau martxan jarri aurretik sortutako ${missing} ikasleren PINak ez daude gordeta. Haientzat PIN berriak sor ditzakezu; aurreko PINek ez dute balioko, beraz eman txartel berriak ikasle horiei.`
                  : "Talde honetako PIN guztiak gordeta daude. PIN berriak sortzen badituzu, aurrekoek ez dute balioko: eman txartel berriak ikasleei."}
              </p>
              <div className="flex flex-wrap gap-4">
                {missing > 0 && (
                  <ActionForm action={regenerateGroupPins} submitLabel={`Sortu PIN berriak gordeta ez daudenei (${missing})`} buttonClassName="btn-secondary">
                    <input type="hidden" name="groupId" value={g.id} />
                  </ActionForm>
                )}
                <ActionForm action={regenerateGroupPins} submitLabel="Sortu PIN berriak talde osoari" buttonClassName="btn-danger">
                  <input type="hidden" name="groupId" value={g.id} />
                  <input type="hidden" name="scope" value="all" />
                </ActionForm>
              </div>
            </>
          )}
        </section>
      )}

      {isDirector && (
        <div className="print-only grid-cols-3 gap-3">
          {rows.map((r) => (
            <div key={r.id} className="rounded-lg border border-dashed border-stone-400 p-3 text-sm" style={{ breakInside: "avoid" }}>
              <div className="text-xs text-stone-500">{u.school.name} · {name}</div>
              <div className="mt-1">Izena: {r.label ? <b>{r.label}</b> : "______________________"}</div>
              <div className="mt-1">Kodea: <b className="font-mono">{r.code}</b></div>
              <div>PINa: <b className="font-mono tracking-widest">{pins.get(r.id) ?? "______"}</b></div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
