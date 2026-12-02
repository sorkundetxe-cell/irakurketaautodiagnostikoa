"use server";

import bcrypt from "bcryptjs";
import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import {
  audit,
  clientIp,
  createStaffSession,
  createStudentSession,
  destroySession,
  isLocked,
  recordAttempt,
  verifySecret,
} from "@/lib/auth";

// Denbora berdintzeko (erabiltzailea existitzen ez denean ere hash bat egiaztatzen da)
const DUMMY_HASH = bcrypt.hashSync("ez-dago-erabiltzailerik", 12);

export type FormState = { error?: string; ok?: string } | undefined;

const LOCKED_MSG = "Saiakera oker gehiegi. Itxaron 15 minutu eta saiatu berriro.";
// Mezu bera erabiltzailea existitzen ez denean eta pasahitza okerra denean (ez da kontuak asmatzen laguntzen)
const BAD_STAFF = "Helbide elektronikoa edo pasahitza ez da zuzena.";
const BAD_STUDENT = "Kodea edo PINa ez da zuzena.";

export async function staffLogin(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(200) })
    .safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: BAD_STAFF };
  const { email, password } = parsed.data;
  const ip = clientIp();
  const key = `staff:${email}`;
  if (await isLocked(key, ip)) return { error: LOCKED_MSG };

  const user = await db.query.staffUsers.findFirst({
    where: and(eq(schema.staffUsers.email, email), eq(schema.staffUsers.active, true), isNull(schema.staffUsers.deletedAt)),
  });
  const ok = user ? await verifySecret(password, user.passwordHash) : await verifySecret(password, DUMMY_HASH).then(() => false);
  await recordAttempt(key, ip, !!(user && ok));
  if (!user || !ok) return { error: BAD_STAFF };

  await createStaffSession(user.id);
  await audit({ kind: "staff", id: user.id }, user.schoolId, "login");
  redirect(user.role === "ADMIN" ? "/admin" : "/irakasle");
}

export async function studentLogin(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({ code: z.string().trim().toUpperCase().min(5).max(40), pin: z.string().trim().regex(/^\d{6}$/) })
    .safeParse({ code: form.get("code"), pin: form.get("pin") });
  if (!parsed.success) return { error: BAD_STUDENT };
  const { code, pin } = parsed.data;
  const ip = clientIp();
  const key = `student:${code}`;
  if (await isLocked(key, ip)) return { error: LOCKED_MSG };

  const st = await db.query.students.findFirst({
    where: and(eq(schema.students.code, code), eq(schema.students.active, true), isNull(schema.students.deletedAt)),
    with: { school: true },
  });
  const ok = st ? await verifySecret(pin, st.pinHash) : await verifySecret(pin, DUMMY_HASH).then(() => false);
  await recordAttempt(key, ip, !!(st && ok));
  if (!st || !ok || st.school.status !== "ACTIVE") return { error: BAD_STUDENT };

  await createStudentSession(st.id);
  await audit({ kind: "student", id: st.id }, st.schoolId, "login");
  redirect("/ikaslea");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
