import { and, eq, inArray } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/db";
import { accessibleGroupIds, canAccessGroup } from "@/lib/access";
import { audit, getCurrentUser } from "@/lib/auth";
import { DIMENSION_LABEL, DIMENSIONS, groupName } from "@/lib/labels";
import { scoresForAttempts } from "@/lib/results";
import { overallScore } from "@/lib/scoring";
import { listSchoolYears, yearLabel } from "@/lib/schoolYear";

export const dynamic = "force-dynamic";

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // CSV injekzioa saihesteko (Excel formulak)
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/**
 * CSV esportazioa. Baimenak zerbitzarian:
 * - Ikasleek eta saiorik gabekoek: 401/403.
 * - schoolId EZ da eskaeratik hartzen; saioko erabiltzailearena.
 * - ?taldea=ID → talde horretara sarbidea behar da.
 * - ?ikasturtea=2026 (taldea gabe) → erabiltzaileak ikus ditzakeen talde guztiak ikasturte horretan.
 */
export async function GET(req: NextRequest) {
  const u = await getCurrentUser();
  if (!u) return NextResponse.json({ error: "Saioa hasi behar da." }, { status: 401 });
  if (u.kind !== "staff" || !u.schoolId || u.role === "ADMIN" || u.school?.status !== "ACTIVE")
    return NextResponse.json({ error: "Ez duzu baimenik." }, { status: 403 });
  const staff = { ...u, schoolId: u.schoolId };

  const groupParam = req.nextUrl.searchParams.get("taldea");
  let groupIds: string[];
  if (groupParam) {
    if (!(await canAccessGroup(staff, groupParam))) return NextResponse.json({ error: "Ez duzu baimenik." }, { status: 403 });
    groupIds = [groupParam];
  } else {
    const years = await listSchoolYears(staff.schoolId);
    const wanted = Number(req.nextUrl.searchParams.get("ikasturtea"));
    const year = years.find((y) => y.startYear === wanted) ?? years.find((y) => y.isCurrent)!;
    groupIds = await accessibleGroupIds(staff, year.id);
  }

  const rows = groupIds.length
    ? await db
        .select({
          attemptId: schema.attempts.id,
          status: schema.attempts.status,
          submittedAt: schema.attempts.submittedAt,
          code: schema.students.code,
          label: schema.students.label,
          startYear: schema.schoolYears.startYear,
          stage: schema.groups.stage,
          grade: schema.groups.grade,
          letter: schema.groups.letter,
          test: schema.tests.title,
          phase: schema.testSessions.phase,
          version: schema.testSessions.version,
        })
        .from(schema.attempts)
        .innerJoin(schema.students, eq(schema.students.id, schema.attempts.studentId))
        .innerJoin(schema.enrollments, eq(schema.enrollments.id, schema.attempts.enrollmentId))
        .innerJoin(schema.groups, eq(schema.groups.id, schema.enrollments.groupId))
        .innerJoin(schema.schoolYears, eq(schema.schoolYears.id, schema.enrollments.schoolYearId))
        .innerJoin(schema.testSessions, eq(schema.testSessions.id, schema.attempts.sessionId))
        .innerJoin(schema.tests, eq(schema.tests.id, schema.testSessions.testId))
        .where(and(inArray(schema.groups.id, groupIds), eq(schema.students.schoolId, staff.schoolId)))
    : [];
  const scores = await scoresForAttempts(rows.map((r) => r.attemptId));

  const header = ["Ikasturtea", "Etapa", "Maila", "Taldea", "Kodea", "Etiketa", "Proba", "Fasea", "Bertsioa", "Data", "Egoera", ...DIMENSIONS.map((d) => DIMENSION_LABEL[d]), "OROKORRA"];
  const lines = [header.join(",")];
  rows
    .sort((a, b) => a.code.localeCompare(b.code) || (a.submittedAt?.getTime() ?? 0) - (b.submittedAt?.getTime() ?? 0))
    .forEach((r) => {
      const s = scores.get(r.attemptId) ?? {};
      lines.push(
        [
          yearLabel(r.startYear),
          r.stage,
          r.grade,
          groupName(r),
          r.code,
          r.label ?? "",
          r.test,
          r.phase === "INITIAL" ? "Hasierakoa" : "Ondorengoa",
          r.version,
          r.submittedAt ? r.submittedAt.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }) : "",
          r.status === "GRADED" ? "Zuzenduta" : r.status === "SUBMITTED" ? "Zuzentzeko zain" : "Egiten",
          ...DIMENSIONS.map((d) => s[d] ?? ""),
          overallScore(s) ?? "",
        ]
          .map(csvCell)
          .join(","),
      );
    });

  await audit({ kind: "staff", id: staff.id }, staff.schoolId, "export.csv", groupParam ?? "school", { rows: rows.length });
  const name = `irakurketa-${u.school!.code}-${new Date().toISOString().slice(0, 10)}.csv`;
  return new NextResponse("﻿" + lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
