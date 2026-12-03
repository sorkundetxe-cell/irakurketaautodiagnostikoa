"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { audit, clientIp, hashSecret, isLocked, recordAttempt } from "@/lib/auth";
import { firstError, passwordSchema, schoolCodeSchema } from "@/lib/validation";
import type { FormState } from "../login/actions";

/** Ikastetxe berriaren alta-eskaera: PENDING egoeran geratzen da administratzaileak onartu arte. */
export async function requestSchool(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({
      schoolName: z.string().trim().min(3).max(200),
      schoolCode: schoolCodeSchema,
      type: z.enum(["LH", "DBH", "IPI"]),
      ownership: z.enum(["PUBLIKOA", "ITUNPEKOA", "PRIBATUA"]),
      municipality: z.string().trim().max(120).optional(),
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().toLowerCase().email("Helbide elektroniko okerra."),
      password: passwordSchema,
      consent: z.literal("on", { errorMap: () => ({ message: "Pribatutasun-baldintzak onartu behar dira." }) }),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const d = parsed.data;

  // Spam saihesteko muga IP bakoitzeko
  const ip = clientIp();
  if (await isLocked(`signup:${ip}`, null)) return { error: "Eskaera gehiegi. Saiatu geroago." };
  await recordAttempt(`signup:${ip}`, ip, false);

  if (await db.query.schools.findFirst({ where: eq(schema.schools.code, d.schoolCode) }))
    return { error: "Kode hori duen ikastetxe bat badago jada. Jarri harremanetan zure zuzendaritzarekin edo administratzailearekin." };
  if (await db.query.staffUsers.findFirst({ where: eq(schema.staffUsers.email, d.email) }))
    return { error: "Helbide horrekin kontu bat badago jada." };

  const passwordHash = await hashSecret(d.password);
  await db.transaction(async (tx) => {
    const [school] = await tx
      .insert(schema.schools)
      .values({ code: d.schoolCode, name: d.schoolName, type: d.type, ownership: d.ownership, municipality: d.municipality || null, status: "PENDING" })
      .returning();
    const [u] = await tx
      .insert(schema.staffUsers)
      .values({ email: d.email, name: d.name, passwordHash, role: "DIRECTOR", schoolId: school.id })
      .returning();
    await tx.insert(schema.auditLogs).values({ actorType: "STAFF", actorId: u.id, schoolId: school.id, action: "school.requested" });
  });
  await audit({ kind: "system" }, null, "school.request.received", d.schoolCode);
  return { ok: "Eskaera jaso da. Administratzaileak ikastetxea egiaztatu ondoren sartu ahal izango zara zure helbide eta pasahitzarekin." };
}
