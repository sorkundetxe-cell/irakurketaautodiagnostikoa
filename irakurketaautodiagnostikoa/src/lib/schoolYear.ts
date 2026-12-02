import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";

/** Ikasturtea irailaren 1ean hasten da. 2026-12-02 → 2026 (2026-27). */
export function currentStartYear(now: Date = new Date()): number {
  const y = now.getFullYear();
  return now.getMonth() >= 8 ? y : y - 1; // getMonth: 8 = iraila
}

export function yearLabel(startYear: number): string {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/** Ikasturtea existitzen dela ziurtatzen du (sortu behar bada, sortu) eta bere id-a itzultzen du. */
export async function ensureSchoolYear(schoolId: string, startYear: number): Promise<string> {
  const existing = await db.query.schoolYears.findFirst({
    where: and(eq(schema.schoolYears.schoolId, schoolId), eq(schema.schoolYears.startYear, startYear)),
  });
  if (existing) return existing.id;
  const [row] = await db
    .insert(schema.schoolYears)
    .values({ schoolId, startYear })
    .onConflictDoNothing()
    .returning();
  if (row) return row.id;
  const again = await db.query.schoolYears.findFirst({
    where: and(eq(schema.schoolYears.schoolId, schoolId), eq(schema.schoolYears.startYear, startYear)),
  });
  return again!.id;
}

/** Ikastetxearen ikasturte guztiak (berrienetik zaharrenera), unekoa beti barne. */
export async function listSchoolYears(schoolId: string) {
  await ensureSchoolYear(schoolId, currentStartYear());
  const rows = await db.query.schoolYears.findMany({
    where: eq(schema.schoolYears.schoolId, schoolId),
    orderBy: (t, { desc }) => [desc(t.startYear)],
  });
  return rows.map((r) => ({ ...r, label: yearLabel(r.startYear), isCurrent: r.startYear === currentStartYear() }));
}
