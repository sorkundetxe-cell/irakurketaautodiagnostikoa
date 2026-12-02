// DEMO-DATUAK — garapenerako bakarrik. Ez exekutatu inoiz produkzioan.
// Ikastetxe fiktizio bat sortzen du bi ikasturtetan (aurrekoa eta unekoa), probekin, emaitzekin eta esku-hartzeekin.
import bcrypt from "bcryptjs";
import { readFileSync } from "fs";
import { eq } from "drizzle-orm";
import { db, pool, schema } from "../src/db";
import { generatePin, studentCode } from "../src/lib/codes";
import { currentStartYear, ensureSchoolYear } from "../src/lib/schoolYear";
import { testImportSchema } from "../src/lib/testImport";
import { insertTest } from "../src/lib/testStore";

const DEMO_CODE = "DEMO01";

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "yes")
    throw new Error("Demo-datuak ez dira produkzioan sortzen.");
  if (await db.query.schools.findFirst({ where: eq(schema.schools.code, DEMO_CODE) })) {
    console.log("Demo-ikastetxea badago jada. Ez da ezer aldatu.");
    return;
  }
  const pw = (p: string) => bcrypt.hash(p, 12);
  const demoPassword = "Demo-Irakurketa-2026";

  // Probak (plataforma osorakoak)
  const tests: Record<string, string> = {};
  for (const f of ["proba-dbh-adibidea.json", "proba-lh-adibidea.json"]) {
    const t = testImportSchema.parse(JSON.parse(readFileSync(`examples/${f}`, "utf8")));
    tests[t.stage] = await insertTest(t, null);
  }

  const [school] = await db
    .insert(schema.schools)
    .values({ code: DEMO_CODE, name: "Demo Ikastetxea (fiktizioa)", type: "IPI", municipality: "Herri Fiktizioa", status: "ACTIVE", approvedAt: new Date() })
    .returning();
  const [admin] = await db.insert(schema.staffUsers).values({ email: "admin@demo.eus", name: "Admin Demo", role: "ADMIN", passwordHash: await pw(demoPassword) }).returning();
  const [dir] = await db.insert(schema.staffUsers).values({ email: "zuzendaritza@demo.eus", name: "Zuzendari Demo", role: "DIRECTOR", schoolId: school.id, passwordHash: await pw(demoPassword) }).returning();
  const [teacher] = await db.insert(schema.staffUsers).values({ email: "irakaslea@demo.eus", name: "Irakasle Demo", role: "TEACHER", schoolId: school.id, passwordHash: await pw(demoPassword) }).returning();
  void admin;

  const cur = currentStartYear();
  const prevYearId = await ensureSchoolYear(school.id, cur - 1);
  const curYearId = await ensureSchoolYear(school.id, cur);

  const mkGroup = async (yearId: string, stage: "LH" | "DBH", grade: number) => {
    const [g] = await db.insert(schema.groups).values({ schoolId: school.id, schoolYearId: yearId, stage, grade, letter: "A" }).returning();
    await db.insert(schema.teacherAssignments).values({ groupId: g.id, staffUserId: teacher.id });
    return g;
  };
  const prev = { lh5: await mkGroup(prevYearId, "LH", 5), dbh1: await mkGroup(prevYearId, "DBH", 1) };
  const curr = { lh6: await mkGroup(curYearId, "LH", 6), dbh2: await mkGroup(curYearId, "DBH", 2) };

  const credentials: string[] = [];
  const seeded = (i: number) => ((i * 9301 + 49297) % 233280) / 233280; // sasi-ausazko determinista

  const simulate = async (groupId: string, stage: "LH" | "DBH", phase: "INITIAL" | "POST", date: Date, enrollments: { id: string; studentId: string }[], skill: (i: number) => number) => {
    const testId = tests[stage];
    const version = phase === "INITIAL" ? "A" : "B";
    const [s] = await db.insert(schema.testSessions).values({ groupId, testId, phase, version, openedById: teacher.id, openedAt: date, closedAt: new Date(date.getTime() + 3600_000) }).returning();
    const form = await db.query.testForms.findFirst({ where: (f, { and, eq }) => and(eq(f.testId, testId), eq(f.version, version)), with: { questions: true } });
    for (const [i, e] of enrollments.entries()) {
      const p = skill(i);
      const [a] = await db.insert(schema.attempts).values({ sessionId: s.id, studentId: e.studentId, enrollmentId: e.id, status: "GRADED", startedAt: date, submittedAt: date, gradedAt: date }).returning();
      for (const [k, q] of form!.questions.entries()) {
        const r = seeded(i * 31 + k * 7 + (phase === "POST" ? 3 : 0));
        if (q.type === "SINGLE_CHOICE") {
          const correct = r < p;
          await db.insert(schema.answers).values({ attemptId: a.id, questionId: q.id, selectedOptionId: correct ? q.correctOptionId : q.options!.find((o) => o.id !== q.correctOptionId)!.id, autoScore: correct ? 1 : 0 });
        } else {
          const score = Math.max(0, Math.min(3, Math.round(p * 3 + (r - 0.5) * 1.5)));
          await db.insert(schema.answers).values({ attemptId: a.id, questionId: q.id, text: "(demo erantzuna)", teacherScore: score, gradedById: teacher.id, gradedAt: date });
        }
      }
    }
  };

  // Ikasle bakoitza: aurreko ikasturtean talde batean, uneko ikasturtean hurrengo mailan (ibilbidea)
  for (const [from, to, stage, n] of [[prev.lh5, curr.lh6, "LH", 8], [prev.dbh1, curr.dbh2, "DBH", 10]] as const) {
    const prevEnr: { id: string; studentId: string }[] = [];
    const curEnr: { id: string; studentId: string }[] = [];
    for (let i = 0; i < n; i++) {
      const pin = generatePin();
      const [st] = await db.insert(schema.students).values({ schoolId: school.id, code: studentCode(DEMO_CODE), pinHash: await pw(pin) }).returning();
      credentials.push(`${st.code}  PIN ${pin}  (${stage}${to.grade}A)`);
      const [e1] = await db.insert(schema.enrollments).values({ studentId: st.id, groupId: from.id, schoolYearId: prevYearId }).returning();
      const [e2] = await db.insert(schema.enrollments).values({ studentId: st.id, groupId: to.id, schoolYearId: curYearId }).returning();
      prevEnr.push({ id: e1.id, studentId: st.id });
      curEnr.push({ id: e2.id, studentId: st.id });
    }
    const base = (i: number) => 0.3 + seeded(i + (stage === "LH" ? 100 : 200)) * 0.55;
    await simulate(from.id, stage, "INITIAL", new Date(cur - 1, 9, 15), prevEnr, base);
    await simulate(from.id, stage, "POST", new Date(cur, 3, 20), prevEnr, (i) => Math.min(0.95, base(i) + 0.12));
    await simulate(to.id, stage, "INITIAL", new Date(cur, 9, 14), curEnr, (i) => Math.min(0.95, base(i) + 0.08));
    const [iv] = await db
      .insert(schema.interventions)
      .values({ schoolId: school.id, schoolYearId: prevYearId, groupId: from.id, createdById: teacher.id, strategy: "Inferentziak egiteko galdera-jokoa testu laburrekin", dimension: "INFERENTZIALA", mode: "SMALL_GROUP", startDate: new Date(cur, 0, 10), endDate: new Date(cur, 2, 28), sessionCount: 10 })
      .returning();
    await db.insert(schema.interventionStudents).values(prevEnr.slice(0, 3).map((e) => ({ interventionId: iv.id, studentId: e.studentId })));
  }
  // Uneko ikasturtean saio bat irekita, ikasleek proba egin dezaten
  await db.insert(schema.testSessions).values({ groupId: curr.dbh2.id, testId: tests.DBH, phase: "POST", version: "B", openedById: teacher.id });
  await db.insert(schema.testSessions).values({ groupId: curr.lh6.id, testId: tests.LH, phase: "POST", version: "B", openedById: teacher.id });

  console.log("\nDemo-datuak sortuta. Pasahitza (langile guztiak):", demoPassword);
  console.log("  admin@demo.eus · zuzendaritza@demo.eus · irakaslea@demo.eus");
  console.log("Ikasleak:\n  " + credentials.join("\n  "));
  void dir;
}

main()
  .then(() => pool.end())
  .catch(async (e) => { console.error(e); await pool.end(); process.exit(1); });
