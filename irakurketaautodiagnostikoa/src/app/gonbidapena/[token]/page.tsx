import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { Logo } from "@/components/ui";
import { sha256 } from "@/lib/codes";
import { ROLE_LABEL } from "@/lib/labels";
import Form from "./Form";

export default async function Page({ params }: { params: { token: string } }) {
  const inv = await db.query.invitations.findFirst({
    where: and(eq(schema.invitations.tokenHash, sha256(params.token)), isNull(schema.invitations.usedAt), gt(schema.invitations.expiresAt, new Date())),
  });
  const school = inv ? await db.query.schools.findFirst({ where: eq(schema.schools.id, inv.schoolId) }) : null;
  return (
    <main className="mx-auto max-w-md space-y-6 p-6">
      <Logo />
      {!inv || !school ? (
        <p className="alert-error">Esteka hau ez da baliozkoa: erabili da jada edo baliogabetu egin da. Eskatu berri bat zure ikastetxeko zuzendaritzari.</p>
      ) : (
        <>
          <div>
            <h1 className="h1">Ongi etorri</h1>
            <p className="muted mt-1">{school.name} ikastetxera gonbidatu zaituzte, {ROLE_LABEL[inv.role].toLowerCase()} gisa.{inv.role === "DIRECTOR" && " Kontua sortu ondoren, zure ikastetxeko irakasleak gonbidatu ahal izango dituzu."}</p>
          </div>
          <Form token={params.token} email={inv.email} />
          <p className="text-center text-sm"><a href="/laguntza" target="_blank" rel="noopener" className="link">Nola egin? Ikusi bideoak eta urratsez urratseko gida</a></p>
        </>
      )}
    </main>
  );
}
