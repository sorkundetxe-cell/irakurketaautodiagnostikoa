"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { audit, requireStaff } from "@/lib/auth";
import { testImportSchema } from "@/lib/testImport";
import { insertTest } from "@/lib/testStore";
import type { FormState } from "../login/actions";

export async function setSchoolStatus(form: FormData) {
  const admin = await requireStaff(["ADMIN"]);
  const { id, status } = z
    .object({ id: z.string(), status: z.enum(["ACTIVE", "SUSPENDED", "PENDING"]) })
    .parse(Object.fromEntries(form));
  await db
    .update(schema.schools)
    .set({ status, approvedAt: status === "ACTIVE" ? new Date() : undefined })
    .where(eq(schema.schools.id, id));
  await audit({ kind: "staff", id: admin.id }, id, `school.status.${status}`);
  revalidatePath("/admin");
}

export async function importTest(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireStaff(["ADMIN"]);
  let json: unknown;
  try {
    json = JSON.parse(String(form.get("json") ?? ""));
  } catch {
    return { error: "JSON formatua ez da zuzena." };
  }
  const parsed = testImportSchema.safeParse(json);
  if (!parsed.success) return { error: parsed.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).slice(0, 5).join(" · ") };
  const id = await insertTest(parsed.data, null);
  await audit({ kind: "staff", id: admin.id }, null, "test.imported", id);
  revalidatePath("/admin/probak");
  return { ok: `"${parsed.data.title}" proba inportatuta.` };
}

export async function toggleTest(form: FormData) {
  const admin = await requireStaff(["ADMIN"]);
  const { id, active } = z.object({ id: z.string(), active: z.enum(["true", "false"]) }).parse(Object.fromEntries(form));
  await db.update(schema.tests).set({ active: active === "true" }).where(eq(schema.tests.id, id));
  await audit({ kind: "staff", id: admin.id }, null, "test.toggle", id, { active });
  revalidatePath("/admin/probak");
}
