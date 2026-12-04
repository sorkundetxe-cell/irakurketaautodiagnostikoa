import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { PrintButton } from "@/components/PrintButton";
import { StudentReport } from "@/components/StudentReport";
import { assertStudentAccess } from "@/lib/access";
import { audit, requireSchoolStaff } from "@/lib/auth";
import { StudentName } from "@/components/ui";

export default async function Page({ params }: { params: { id: string } }) {
  const u = await requireSchoolStaff();
  await assertStudentAccess(u, params.id);
  const st = await db.query.students.findFirst({ where: eq(schema.students.id, params.id) });
  if (!st) return null;
  await audit({ kind: "staff", id: u.id }, u.schoolId, "report.student.viewed", st.id);
  return (
    <article className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="muted">{u.school.name}</p>
          <h1 className="h1">Ikaslearen txostena · <StudentName code={st.code} label={st.label} /></h1>
          <p className="muted">Sortze-data: {new Date().toLocaleDateString("eu-ES")}</p>
        </div>
        <PrintButton />
      </header>
      <StudentReport studentId={st.id} />
      <p className="text-xs text-stone-400">Dokumentu konfidentziala. Ikasle-kodeen eta izenen arteko lotura ikastetxean bakarrik gordetzen da.</p>
    </article>
  );
}
