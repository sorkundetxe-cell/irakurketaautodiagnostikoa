"use server";

import { and, eq, gt, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { audit, createStaffSession, hashSecret } from "@/lib/auth";
import { sha256 } from "@/lib/codes";
import { firstError, passwordSchema } from "@/lib/validation";
import type { FormState } from "../../login/actions";

export async function acceptInvitation(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({
      token: z.string().min(20),
      name: z.string().trim().min(2).max(120),
      email: z.string().trim().toLowerCase().email("Helbide elektroniko okerra.").optional(),
      password: passwordSchema,
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { token, name, password } = parsed.data;
  const inv = await db.query.invitations.findFirst({
    where: and(eq(schema.invitations.tokenHash, sha256(token)), isNull(schema.invitations.usedAt), gt(schema.invitations.expiresAt, new Date())),
  });
  if (!inv) return { error: "Esteka hau ez da baliozkoa: erabili da jada edo baliogabetu egin da. Eskatu berri bat zuzendaritzari." };
  // Administratzaileak sortutako alta-estekek ez dute helbiderik: gonbidatuak idazten du
  const email = inv.email ?? parsed.data.email;
  if (!email) return { error: "Idatzi zure helbide elektronikoa." };
  if (await db.query.staffUsers.findFirst({ where: eq(schema.staffUsers.email, email) }))
    return { error: "Helbide horrekin kontu bat badago jada." };

  const passwordHash = await hashSecret(password);
  const userId = await db.transaction(async (tx) => {
    const [u] = await tx
      .insert(schema.staffUsers)
      .values({ email, name, passwordHash, role: inv.role, schoolId: inv.schoolId })
      .returning();
    await tx.update(schema.invitations).set({ usedAt: new Date() }).where(eq(schema.invitations.id, inv.id));
    return u.id;
  });
  await audit({ kind: "staff", id: userId }, inv.schoolId, "invitation.accepted", inv.id);
  await createStaffSession(userId);
  redirect("/irakasle");
}
