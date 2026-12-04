import { encryptPin } from "@/lib/pinCrypto";
import "server-only";
import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { generatePin, randomCode, studentCode } from "./codes";
import { currentStartYear, ensureSchoolYear } from "./schoolYear";

export type DemoCredentials = {
  schoolCode: string;
  schoolName: string;
  director: { email: string; password: string };
  teacher: { email: string; password: string };
  students: { code: string; pin: string; group: string; note: string }[];
};

/** Sasi-ausazko determinista (hazia emanda), datuak errealistak baina errepikagarriak izateko. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const OPEN_SAMPLES: Record<number, string> = {
  3: "Uste dut amaiera sinbolikoa dela, testuan jokoak dioelako “Inork ez du bakarrik aurrera egiten”, eta Brunok gero Dani bilatzen duelako. Bizitzan ere laguntza behar dugu.",
  2: "Sinbolikoa da, mezu bat ematen duelako laguntzeari buruz.",
  1: "Bai, gustatu zait amaiera.",
  0: "",
};

/**
 * Ikastetxe fiktizio bat sortzen du datu errealistekin, plataforma probatzeko:
 * - bi ikasturte (aurrekoa DBH1A, unekoa DBH2A eta DBH2B), ikasle berak bietan (ibilbidea),
 * - hasierako eta ondorengo probak zuzenduta, zuzentzeko zain dauden batzuk, esku-hartzeak,
 * - proba-saio bat irekita, ikasle batzuek orain proba egin dezaten.
 * Pasahitzak eta PINak ausaz sortzen dira eta behin bakarrik erakusten dira.
 */
export async function createDemoSchool(adminId: string): Promise<DemoCredentials> {
  const tests = await db.query.tests.findMany({
    where: and(eq(schema.tests.stage, "DBH"), eq(schema.tests.active, true)),
    with: { forms: { with: { questions: true } } },
  });
  if (!tests.length) throw new Error("Ez dago DBHko probarik. Inportatu probak lehenik.");
  // Benetako probak lehenetsi adibideen aurretik
  tests.sort((a, b) => Number(/adibide|ejemplo|example/i.test(a.title)) - Number(/adibide|ejemplo|example/i.test(b.title)));
  const main = tests.find((t) => t.language === "eu") ?? tests[0];
  const second = tests.find((t) => t.language === "es") ?? main;

  const suffix = randomCode(4);
  const code = `DEMO${suffix}`;
  const name = `Demo ikastetxea ${suffix} (fiktizioa)`;
  const pw = () => `Demo-${randomCode(4)}-${randomCode(4)}`;
  const dirPass = pw();
  const teaPass = pw();
  const dirEmail = `zuzendaritza.${suffix.toLowerCase()}@demo.irakurketa.eus`;
  const teaEmail = `irakaslea.${suffix.toLowerCase()}@demo.irakurketa.eus`;

  const [school] = await db
    .insert(schema.schools)
    .values({ code, name, type: "DBH", ownership: "PUBLIKOA", territory: "DEMO", municipality: "Herri fiktizioa", status: "ACTIVE", approvedAt: new Date() })
    .returning();
  const [director] = await db
    .insert(schema.staffUsers)
    .values({ email: dirEmail, name: "Zuzendari Demo", role: "DIRECTOR", schoolId: school.id, passwordHash: await bcrypt.hash(dirPass, 12) })
    .returning();
  const [teacher] = await db
    .insert(schema.staffUsers)
    .values({ email: teaEmail, name: "Irakasle Demo", role: "TEACHER", schoolId: school.id, passwordHash: await bcrypt.hash(teaPass, 12) })
    .returning();

  const cur = currentStartYear();
  const prevYearId = await ensureSchoolYear(school.id, cur - 1);
  const curYearId = await ensureSchoolYear(school.id, cur);
  const mkGroup = async (yearId: string, grade: number, letter: string) => {
    const [g] = await db.insert(schema.groups).values({ schoolId: school.id, schoolYearId: yearId, stage: "DBH", grade, letter }).returning();
    await db.insert(schema.teacherAssignments).values({ groupId: g.id, staffUserId: teacher.id });
    return g;
  };
  const g1A = await mkGroup(prevYearId, 1, "A");
  const g2A = await mkGroup(curYearId, 2, "A");
  const g2B = await mkGroup(curYearId, 2, "B");

  const rand = rng(code.split("").reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const creds: DemoCredentials["students"] = [];
  type Stu = { id: string; prevEnr?: string; curEnr: string; skill: number; group: string };
  const studs: Stu[] = [];

  const addStudent = async (groupCur: typeof g2A, withPrev: boolean, skill: number, note: string) => {
    const pin = generatePin();
    const [st] = await db
      .insert(schema.students)
      .values({ schoolId: school.id, code: studentCode(code), pinHash: await bcrypt.hash(pin, 10), pinEnc: encryptPin(pin) })
      .returning();
    let prevEnr: string | undefined;
    if (withPrev) {
      const [e] = await db.insert(schema.enrollments).values({ studentId: st.id, groupId: g1A.id, schoolYearId: prevYearId }).returning();
      prevEnr = e.id;
    }
    const [e2] = await db.insert(schema.enrollments).values({ studentId: st.id, groupId: groupCur.id, schoolYearId: curYearId }).returning();
    const gName = `DBH2${groupCur.letter}`;
    creds.push({ code: st.code, pin, group: gName, note });
    studs.push({ id: st.id, prevEnr, curEnr: e2.id, skill, group: gName });
  };
  // DBH2A: aurreko ikasturtean DBH1A-n zeuden (ibilbide osoa). DBH2B: ikasle berriak.
  for (let i = 0; i < 10; i++) await addStudent(g2A, true, 0.25 + rand() * 0.6, i < 3 ? "Errefortzua jaso zuen" : "Ibilbidea 2 ikasturte");
  for (let i = 0; i < 6; i++) await addStudent(g2B, false, 0.3 + rand() * 0.55, "Ikasle berria");

  const formOf = (t: (typeof tests)[number]) => t.forms.find((f) => f.version === "A")!;

  const simulate = async (
    groupId: string,
    test: (typeof tests)[number],
    phase: "INITIAL" | "POST",
    date: Date,
    list: { studentId: string; enrollmentId: string; skill: number }[],
    gradeOpen = true,
  ) => {
    const [s] = await db
      .insert(schema.testSessions)
      .values({ groupId, testId: test.id, phase, version: "A", openedById: teacher.id, openedAt: date, closedAt: new Date(date.getTime() + 3600_000) })
      .returning();
    const qs = formOf(test).questions.sort((a, b) => a.order - b.order);
    for (const st of list) {
      const [a] = await db
        .insert(schema.attempts)
        .values({ sessionId: s.id, studentId: st.studentId, enrollmentId: st.enrollmentId, status: gradeOpen ? "GRADED" : "SUBMITTED", startedAt: date, submittedAt: date, gradedAt: gradeOpen ? date : null })
        .returning();
      const rows: (typeof schema.answers.$inferInsert)[] = [];
      for (const q of qs) {
        // Ulermen kritikoa zailagoa (benetako emaitzetan ikusten den bezala)
        const p = q.dimension === "KRITIKOA" ? st.skill * 0.55 : q.dimension === "LITERALA" ? Math.min(0.97, st.skill + 0.2) : st.skill;
        if (q.type === "SINGLE_CHOICE") {
          const ok = rand() < p;
          const wrong = (q.options ?? []).find((o) => o.id !== q.correctOptionId)?.id ?? null;
          rows.push({ attemptId: a.id, questionId: q.id, selectedOptionId: ok ? q.correctOptionId : wrong, autoScore: ok ? 1 : 0 });
        } else {
          const score = Math.max(0, Math.min(3, Math.round(p * 3 + (rand() - 0.5) * 1.2)));
          rows.push({
            attemptId: a.id,
            questionId: q.id,
            text: OPEN_SAMPLES[score] || null,
            teacherScore: gradeOpen ? score : score === 0 ? 0 : null,
            gradedById: gradeOpen ? teacher.id : null,
            gradedAt: gradeOpen ? date : null,
          });
        }
      }
      if (rows.length) await db.insert(schema.answers).values(rows);
    }
    return s.id;
  };

  const prevList = studs.filter((s) => s.prevEnr).map((s) => ({ studentId: s.id, enrollmentId: s.prevEnr!, skill: s.skill }));
  // 2025-26: hasierakoa (urria) → esku-hartzea → ondorengoa (maiatza)
  await simulate(g1A.id, main, "INITIAL", new Date(cur - 1, 9, 14), prevList);
  const [iv] = await db
    .insert(schema.interventions)
    .values({
      schoolId: school.id,
      schoolYearId: prevYearId,
      groupId: g1A.id,
      createdById: teacher.id,
      strategy: "Ulermen kritikoa: iritzia testuko ebidentziaz arrazoitzeko solasaldi dialogikoak",
      dimension: "KRITIKOA",
      mode: "SMALL_GROUP",
      startDate: new Date(cur, 0, 12),
      endDate: new Date(cur, 3, 10),
      sessionCount: 12,
      notes: "Astean behin, 4 ikasleko taldeetan.",
    })
    .returning();
  await db.insert(schema.interventionStudents).values(prevList.slice(0, 3).map((s) => ({ interventionId: iv.id, studentId: s.studentId })));
  await simulate(g1A.id, main, "POST", new Date(cur, 4, 20), prevList.map((s, i) => ({ ...s, skill: Math.min(0.95, s.skill + (i < 3 ? 0.18 : 0.08)) })));

  // 2026-27: hasierakoa bi taldeetan (gaztelaniazko proba DBH2B-n), batzuk zuzentzeko zain
  const curA = studs.filter((s) => s.group === "DBH2A").map((s) => ({ studentId: s.id, enrollmentId: s.curEnr, skill: Math.min(0.95, s.skill + 0.1) }));
  const curB = studs.filter((s) => s.group === "DBH2B").map((s) => ({ studentId: s.id, enrollmentId: s.curEnr, skill: s.skill }));
  await simulate(g2A.id, main, "INITIAL", new Date(cur, 9, 15), curA.slice(0, 8));
  await simulate(g2B.id, second, "INITIAL", new Date(cur, 9, 16), curB, false); // irekiak zuzentzeko zain

  // Saio irekia: DBH2A-ko azken bi ikasleek orain egin dezakete proba
  await db.insert(schema.testSessions).values({ groupId: g2A.id, testId: main.id, phase: "INITIAL", version: "A", openedById: teacher.id });
  creds.slice(8, 10).forEach((c) => (c.note = "Proba irekia dauka: sartu eta egin"));

  await db.insert(schema.auditLogs).values({ actorType: "STAFF", actorId: adminId, schoolId: school.id, action: "demo.created" });
  void director;
  return { schoolCode: code, schoolName: name, director: { email: dirEmail, password: dirPass }, teacher: { email: teaEmail, password: teaPass }, students: creds };
}
