import { and, eq, isNull } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/db";
import { canAccessGroup } from "@/lib/access";
import { audit, getCurrentUser } from "@/lib/auth";
import { groupName } from "@/lib/labels";
import { decryptPin } from "@/lib/pinCrypto";
import { byStudent } from "@/lib/results";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Zuzendaritza: talde baten kodeak, etiketak eta PINak CSVan. */
export async function GET(req: NextRequest) {
  const u = await getCurrentUser();
  if (!u) return NextResponse.json({ error: "Saioa hasi behar da." }, { status: 401 });
  if (u.kind !== "staff" || !u.schoolId || u.role !== "DIRECTOR" || u.school?.status !== "ACTIVE")
    return NextResponse.json({ error: "Zuzendaritzak bakarrik." }, { status: 403 });
  const staff = { ...u, schoolId: u.schoolId };
  const groupId = req.nextUrl.searchParams.get("taldea") ?? "";
  if (!(await canAccessGroup(staff, groupId))) return NextResponse.json({ error: "Ez duzu baimenik." }, { status: 403 });
  const g = await db.query.groups.findFirst({ where: eq(schema.groups.id, groupId) });
  const rows = (
    await db
      .select({ code: schema.students.code, label: schema.students.label, pinEnc: schema.students.pinEnc })
      .from(schema.enrollments)
      .innerJoin(schema.students, eq(schema.students.id, schema.enrollments.studentId))
      .where(and(eq(schema.enrollments.groupId, groupId), eq(schema.students.schoolId, staff.schoolId), isNull(schema.students.deletedAt)))
  ).sort(byStudent);
  await audit({ kind: "staff", id: u.id }, staff.schoolId, "students.pins.exported", groupId);
  const lines = [["Taldea", "Kodea", "Etiketa", "PINa"].join(";")];
  for (const r of rows) {
    const pin = decryptPin(r.pinEnc);
    // ="012345" → Excelek ez ditu hasierako zeroak kentzen (PINa guk sortua da, 6 digitu)
    const pinCell = pin && /^\d{6}$/.test(pin) ? `"=""${pin}"""` : "";
    lines.push([g ? groupName(g) : "", r.code, r.label ?? ""].map(cell).concat(pinCell).join(";"));
  }
  const name = `kodeak-${g ? groupName(g) : "taldea"}.csv`;
  return new NextResponse("﻿" + lines.join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}
