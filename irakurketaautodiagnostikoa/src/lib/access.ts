import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import type { StaffCtx } from "./auth";

/**
 * BAIMEN-ARAUAK (zerbitzarian, beti):
 * - schoolId inoiz ez da eskaeratik hartzen: saioko erabiltzailearena erabiltzen da.
 * - DIRECTOR: bere ikastetxeko talde eta ikasle guztiak.
 * - TEACHER: esleituta dituen taldeak bakarrik (eta talde horietan matrikulatutako ikasleak, ikasturte guztietako ibilbidea irakurtzeko).
 * - Ikasleek ez dute funtzio hauetara sarbiderik.
 */
type SchoolStaff = StaffCtx & { schoolId: string };

/** Langileak ikus ditzakeen taldeen id-ak (aukeran ikasturte bati mugatuta). */
export async function accessibleGroupIds(staff: SchoolStaff, schoolYearId?: string): Promise<string[]> {
  const conds = [eq(schema.groups.schoolId, staff.schoolId), isNull(schema.groups.deletedAt)];
  if (schoolYearId) conds.push(eq(schema.groups.schoolYearId, schoolYearId));
  if (staff.role === "DIRECTOR") {
    const rows = await db.select({ id: schema.groups.id }).from(schema.groups).where(and(...conds));
    return rows.map((r) => r.id);
  }
  const rows = await db
    .select({ id: schema.groups.id })
    .from(schema.groups)
    .innerJoin(schema.teacherAssignments, eq(schema.teacherAssignments.groupId, schema.groups.id))
    .where(and(...conds, eq(schema.teacherAssignments.staffUserId, staff.id)));
  return rows.map((r) => r.id);
}

export async function canAccessGroup(staff: SchoolStaff, groupId: string): Promise<boolean> {
  const g = await db.query.groups.findFirst({ where: and(eq(schema.groups.id, groupId), isNull(schema.groups.deletedAt)) });
  if (!g || g.schoolId !== staff.schoolId) return false;
  if (staff.role === "DIRECTOR") return true;
  const a = await db.query.teacherAssignments.findFirst({
    where: and(eq(schema.teacherAssignments.groupId, groupId), eq(schema.teacherAssignments.staffUserId, staff.id)),
  });
  return !!a;
}

/** Orrietarako: sarbiderik ez badago, 404 (ez da existitzen den ala ez erakusten). */
export async function assertGroupAccess(staff: SchoolStaff, groupId: string) {
  if (!(await canAccessGroup(staff, groupId))) notFound();
}

export async function canAccessStudent(staff: SchoolStaff, studentId: string): Promise<boolean> {
  const st = await db.query.students.findFirst({ where: eq(schema.students.id, studentId) });
  if (!st || st.schoolId !== staff.schoolId || st.deletedAt) return false;
  if (staff.role === "DIRECTOR") return true;
  const groupIds = await accessibleGroupIds(staff);
  if (!groupIds.length) return false;
  const e = await db.query.enrollments.findFirst({
    where: and(eq(schema.enrollments.studentId, studentId), inArray(schema.enrollments.groupId, groupIds)),
  });
  return !!e;
}

export async function assertStudentAccess(staff: SchoolStaff, studentId: string) {
  if (!(await canAccessStudent(staff, studentId))) notFound();
}

export function assertDirector(staff: StaffCtx) {
  if (staff.role !== "DIRECTOR") notFound();
}
