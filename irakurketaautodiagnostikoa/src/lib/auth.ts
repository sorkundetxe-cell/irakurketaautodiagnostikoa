import "server-only";
import bcrypt from "bcryptjs";
import { and, count, eq, gt, isNull } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, schema } from "@/db";
import { randomToken, sha256 } from "./codes";
import { currentStartYear } from "./schoolYear";

const COOKIE = "ia_session";
export const STAFF_SESSION_HOURS = 8;
export const STUDENT_SESSION_HOURS = 2; // gailu partekatuak: saio laburrak
const LOCK_WINDOW_MIN = 15;
const MAX_FAILS_PER_KEY = 5;
const MAX_FAILS_PER_IP = 30;

export type StaffRole = "ADMIN" | "DIRECTOR" | "TEACHER";

export async function hashSecret(secret: string) {
  return bcrypt.hash(secret, 12);
}
export async function verifySecret(secret: string, hash: string) {
  return bcrypt.compare(secret, hash);
}

export function clientIp(): string | null {
  const h = headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

// ---------- Saiakera-muga ----------
export async function isLocked(key: string, ip: string | null): Promise<boolean> {
  const since = new Date(Date.now() - LOCK_WINDOW_MIN * 60_000);
  const [byKey] = await db
    .select({ n: count() })
    .from(schema.loginAttempts)
    .where(and(eq(schema.loginAttempts.key, key), eq(schema.loginAttempts.success, false), gt(schema.loginAttempts.createdAt, since)));
  if (byKey.n >= MAX_FAILS_PER_KEY) return true;
  if (ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(schema.loginAttempts)
      .where(and(eq(schema.loginAttempts.ip, ip), eq(schema.loginAttempts.success, false), gt(schema.loginAttempts.createdAt, since)));
    if (byIp.n >= MAX_FAILS_PER_IP) return true;
  }
  return false;
}

export async function recordAttempt(key: string, ip: string | null, success: boolean) {
  await db.insert(schema.loginAttempts).values({ key, ip, success });
}

// ---------- Saioak ----------
async function createSession(target: { staffUserId?: string; studentId?: string }, hours: number) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + hours * 3600_000);
  await db.insert(schema.sessions).values({ tokenHash: sha256(token), expiresAt, ...target });
  cookies().set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export const createStaffSession = (staffUserId: string) => createSession({ staffUserId }, STAFF_SESSION_HOURS);
export const createStudentSession = (studentId: string) => createSession({ studentId }, STUDENT_SESSION_HOURS);

export async function destroySession() {
  const token = cookies().get(COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, sha256(token)));
  cookies().delete(COOKIE);
}

export type StaffCtx = {
  kind: "staff";
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  schoolId: string | null;
  school: { id: string; code: string; name: string; type: "LH" | "DBH" | "IPI"; status: string } | null;
};
export type StudentCtx = {
  kind: "student";
  id: string;
  code: string;
  schoolId: string;
  largeText: boolean;
  extraTime: boolean;
  school: { id: string; code: string; name: string; status: string; showStudentResults: boolean };
};

/** Uneko erabiltzailea (eskaera bakoitzeko behin kalkulatua). Datuak beti datu-basetik, ez cookie-tik. */
export const getCurrentUser = cache(async (): Promise<StaffCtx | StudentCtx | null> => {
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.query.sessions.findFirst({
    where: and(eq(schema.sessions.tokenHash, sha256(token)), gt(schema.sessions.expiresAt, new Date())),
  });
  if (!s) return null;
  if (s.staffUserId) {
    const u = await db.query.staffUsers.findFirst({
      where: and(eq(schema.staffUsers.id, s.staffUserId), eq(schema.staffUsers.active, true), isNull(schema.staffUsers.deletedAt)),
      with: { school: true },
    });
    if (!u) return null;
    return {
      kind: "staff",
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      schoolId: u.schoolId,
      school: u.school
        ? { id: u.school.id, code: u.school.code, name: u.school.name, type: u.school.type, status: u.school.status }
        : null,
    };
  }
  if (s.studentId) {
    const st = await db.query.students.findFirst({
      where: and(eq(schema.students.id, s.studentId), eq(schema.students.active, true), isNull(schema.students.deletedAt)),
      with: { school: true },
    });
    if (!st || st.school.status !== "ACTIVE") return null;
    return {
      kind: "student",
      id: st.id,
      code: st.code,
      schoolId: st.schoolId,
      largeText: st.largeText,
      extraTime: st.extraTime,
      school: { id: st.school.id, code: st.school.code, name: st.school.name, status: st.school.status, showStudentResults: st.school.showStudentResults },
    };
  }
  return null;
});

/** Orrietarako: langilea izan behar du (eta, aukeran, rol jakin bat). Ikastetxea ACTIVE egon behar da. */
export async function requireStaff(roles?: StaffRole[]): Promise<StaffCtx> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  if (u.kind !== "staff") redirect("/ikaslea");
  if (u.role !== "ADMIN" && u.school?.status !== "ACTIVE") redirect("/zain");
  if (roles && !roles.includes(u.role)) redirect(u.role === "ADMIN" ? "/admin" : "/irakasle");
  return u;
}

/** Ikastetxe bati lotutako langilea (zuzendaria edo irakaslea). */
export async function requireSchoolStaff(roles: Array<"DIRECTOR" | "TEACHER"> = ["DIRECTOR", "TEACHER"]) {
  const u = await requireStaff(roles);
  if (!u.schoolId || !u.school) redirect("/login");
  return u as StaffCtx & { schoolId: string; school: NonNullable<StaffCtx["school"]> };
}

export async function requireStudent(): Promise<StudentCtx> {
  const u = await getCurrentUser();
  if (!u) redirect("/login?ikaslea=1");
  if (u.kind !== "student") redirect("/irakasle");
  return u;
}

/** Ikaslearen uneko ikasturteko matrikula (taldea barne). */
export async function currentEnrollment(studentId: string) {
  const startYear = currentStartYear();
  const rows = await db.query.enrollments.findMany({
    where: eq(schema.enrollments.studentId, studentId),
    with: { group: true, schoolYear: true },
  });
  return rows.find((r) => r.schoolYear.startYear === startYear) ?? null;
}

export async function audit(
  actor: { kind: "staff" | "student" | "system"; id?: string | null },
  schoolId: string | null,
  action: string,
  target?: string | null,
  meta?: Record<string, unknown>,
) {
  await db.insert(schema.auditLogs).values({
    actorType: actor.kind.toUpperCase(),
    actorId: actor.id ?? null,
    schoolId,
    action,
    target: target ?? null,
    meta: meta ?? null,
  });
}
