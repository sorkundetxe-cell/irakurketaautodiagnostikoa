"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { audit, requireStaff } from "@/lib/auth";
import { testImportSchema } from "@/lib/testImport";
import { insertTest } from "@/lib/testStore";
import { createInvitationLink } from "@/lib/invitations";
import { parseSchoolList } from "@/lib/schoolImport";
import { createDemoSchool, type DemoCredentials } from "@/lib/demo";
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

export type SchoolLink = { code: string; name: string; municipality: string | null; ownership: string | null; type: string; link: string; status: "berria" | "lehendik" };


/** Ikastetxeak multzoka sortu (ACTIVE) eta bakoitzari zuzendaritzarako alta-esteka bat eman. */
export async function bulkCreateSchools(
  _: { error?: string; ok?: string; data?: SchoolLink[] } | undefined,
  form: FormData,
): Promise<{ error?: string; ok?: string; data?: SchoolLink[] }> {
  const admin = await requireStaff(["ADMIN"]);
  const { rows, errors } = parseSchoolList(String(form.get("list") ?? ""));
  if (!rows.length) return { error: errors[0] ?? "Ez dago ikastetxerik zerrendan." };
  const out: SchoolLink[] = [];
  for (const r of rows) {
    let school = await db.query.schools.findFirst({ where: eq(schema.schools.code, r.code) });
    let status: SchoolLink["status"] = "lehendik";
    if (!school) {
      [school] = await db
        .insert(schema.schools)
        .values({ ...r, status: "ACTIVE", approvedAt: new Date() })
        .returning();
      status = "berria";
      await audit({ kind: "staff", id: admin.id }, school.id, "school.created.bulk", r.code);
    }
    const link = await createInvitationLink({ schoolId: school.id, role: "DIRECTOR", email: null, createdById: admin.id, revokePrevious: true });
    out.push({ code: school.code, name: school.name, municipality: school.municipality, ownership: school.ownership, type: school.type, link, status });
  }
  revalidatePath("/admin");
  const created = out.filter((o) => o.status === "berria").length;
  return {
    ok: `${created} ikastetxe sortuta, ${out.length - created} lehendik zeuden. ${out.length} alta-esteka (iraungitzerik gabe, erabilera bakarrekoak; ikastetxe bakoitzaren aurreko estekak baliogabetuta).${errors.length ? ` Kontuz: ${errors.length} lerro saltatuta: ${errors.slice(0, 3).join(" ")}` : ""}`,
    data: out,
  };
}

/** Ikastetxe bati zuzendaritzarako alta-esteka berria. */
export async function newDirectorLink(
  _: { error?: string; ok?: string; data?: string } | undefined,
  form: FormData,
): Promise<{ error?: string; ok?: string; data?: string }> {
  const admin = await requireStaff(["ADMIN"]);
  const schoolId = String(form.get("schoolId"));
  const school = await db.query.schools.findFirst({ where: eq(schema.schools.id, schoolId) });
  if (!school) return { error: "Ikastetxea ez da aurkitu." };
  const link = await createInvitationLink({ schoolId, role: "DIRECTOR", email: null, createdById: admin.id, revokePrevious: true });
  await audit({ kind: "staff", id: admin.id }, schoolId, "invitation.director.created");
  return { ok: "Esteka sortuta (aurrekoa baliogabetuta)", data: link };
}

/** Ikastetxe fiktizio bat sortu datuekin, plataforma rol guztietatik probatzeko. */
export async function createDemo(
  _: { error?: string; ok?: string; data?: DemoCredentials } | undefined,
): Promise<{ error?: string; ok?: string; data?: DemoCredentials }> {
  const admin = await requireStaff(["ADMIN"]);
  try {
    const data = await createDemoSchool(admin.id);
    revalidatePath("/admin");
    return { ok: `${data.schoolName} sortuta.`, data };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Errorea demo-ikastetxea sortzean." };
  }
}

/** Biltegian prest dauden probak inportatu (fitxategi bat edo guztiak). Izenburu bera duena ez da berriz sartzen. */
export async function importBundled(form: FormData) {
  const admin = await requireStaff(["ADMIN"]);
  const { BUNDLED_TESTS } = await import("@/data/probak");
  const which = String(form.get("file") ?? "");
  const existing = new Set((await db.query.tests.findMany({ columns: { title: true } })).map((t) => t.title));
  for (const b of BUNDLED_TESTS) {
    if (which !== "*" && b.file !== which) continue;
    const parsed = testImportSchema.safeParse(b.data);
    if (!parsed.success || existing.has(parsed.data.title)) continue;
    const id = await insertTest(parsed.data, null);
    await audit({ kind: "staff", id: admin.id }, null, "test.imported", id, { file: b.file });
  }
  revalidatePath("/admin/probak");
}
