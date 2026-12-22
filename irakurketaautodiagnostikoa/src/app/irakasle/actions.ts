"use server";

import { encryptPin } from "@/lib/pinCrypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { canAccessGroup, canAccessStudent } from "@/lib/access";
import { finalizeAttempt, refreshGradedStatus } from "@/lib/attempts";
import { audit, hashSecret, requireSchoolStaff } from "@/lib/auth";
import { generatePin, randomToken, sha256, studentCode } from "@/lib/codes";
import { DIMENSIONS, STAGE_MAX_GRADE } from "@/lib/labels";
import { currentStartYear, ensureSchoolYear } from "@/lib/schoolYear";

export type ActionState<T = unknown> = { error?: string; ok?: string; data?: T } | undefined;

const directorOnly = async () => {
  const u = await requireSchoolStaff(["DIRECTOR"]);
  return u;
};

function stageAllowed(schoolType: "LH" | "DBH" | "IPI", stage: "LH" | "DBH") {
  return schoolType === "IPI" || schoolType === stage;
}

// ---------------- Ikasturteak ----------------
export async function createSchoolYear(form: FormData) {
  const u = await directorOnly();
  const startYear = z.coerce.number().int().parse(form.get("startYear"));
  const cur = currentStartYear();
  if (startYear < cur - 10 || startYear > cur + 1) throw new Error("Ikasturte hori ezin da sortu.");
  await ensureSchoolYear(u.schoolId, startYear);
  await audit({ kind: "staff", id: u.id }, u.schoolId, "schoolYear.created", String(startYear));
  revalidatePath("/irakasle", "layout");
}

// ---------------- Taldeak ----------------
export async function createGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const u = await directorOnly();
  const p = z
    .object({
      startYear: z.coerce.number().int(),
      stage: z.enum(["LH", "DBH"]),
      grade: z.coerce.number().int().min(1).max(6),
      letter: z.string().trim().toUpperCase().regex(/^[A-Z]{1,2}$/, "Letra bat edo bi (A, B…)."),
    })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.errors[0].message };
  const { startYear, stage, grade, letter } = p.data;
  if (!stageAllowed(u.school.type, stage)) return { error: "Etapa hori ez dagokio ikastetxe mota honi." };
  if (grade > STAGE_MAX_GRADE[stage]) return { error: `${stage}n maila 1-${STAGE_MAX_GRADE[stage]} artekoa da.` };
  const yearId = await ensureSchoolYear(u.schoolId, startYear);
  const [g] = await db
    .insert(schema.groups)
    .values({ schoolId: u.schoolId, schoolYearId: yearId, stage, grade, letter })
    .onConflictDoNothing()
    .returning();
  if (!g) return { error: "Talde hori badago jada ikasturte honetan." };
  await audit({ kind: "staff", id: u.id }, u.schoolId, "group.created", g.id);
  revalidatePath("/irakasle/taldeak");
  return { ok: `${stage}${grade}${letter} taldea sortuta.` };
}

export async function assignTeacher(form: FormData) {
  const u = await directorOnly();
  const { groupId, staffUserId, op } = z
    .object({ groupId: z.string(), staffUserId: z.string(), op: z.enum(["add", "remove"]) })
    .parse(Object.fromEntries(form));
  if (!(await canAccessGroup(u, groupId))) throw new Error("Ez dago baimenik.");
  const t = await db.query.staffUsers.findFirst({ where: eq(schema.staffUsers.id, staffUserId) });
  if (!t || t.schoolId !== u.schoolId) throw new Error("Ez dago baimenik.");
  if (op === "add") await db.insert(schema.teacherAssignments).values({ groupId, staffUserId }).onConflictDoNothing();
  else
    await db
      .delete(schema.teacherAssignments)
      .where(and(eq(schema.teacherAssignments.groupId, groupId), eq(schema.teacherAssignments.staffUserId, staffUserId)));
  await audit({ kind: "staff", id: u.id }, u.schoolId, `group.teacher.${op}`, groupId, { staffUserId });
  revalidatePath(`/irakasle/taldeak/${groupId}`);
}

// ---------------- Ikasleak ----------------
export type NewCredential = { code: string; pin: string };

export async function addStudents(_: ActionState<NewCredential[]>, form: FormData): Promise<ActionState<NewCredential[]>> {
  const u = await requireSchoolStaff();
  const p = z.object({ groupId: z.string(), count: z.coerce.number().int().min(1).max(40) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Ikasle kopurua 1 eta 40 artean." };
  const { groupId, count } = p.data;
  if (!(await canAccessGroup(u, groupId))) return { error: "Ez dago baimenik." };
  const group = await db.query.groups.findFirst({ where: eq(schema.groups.id, groupId) });
  if (!group) return { error: "Taldea ez da aurkitu." };

  const created: NewCredential[] = [];
  await db.transaction(async (tx) => {
    for (let i = 0; i < count; i++) {
      const pin = generatePin();
      const pinHash = await hashSecret(pin);
      for (let tries = 0; tries < 5; tries++) {
        const code = studentCode(u.school.code);
        const [st] = await tx
          .insert(schema.students)
          .values({ schoolId: u.schoolId, code, pinHash, pinEnc: encryptPin(pin) })
          .onConflictDoNothing()
          .returning();
        if (st) {
          await tx.insert(schema.enrollments).values({ studentId: st.id, groupId, schoolYearId: group.schoolYearId });
          created.push({ code, pin });
          break;
        }
      }
    }
  });
  await audit({ kind: "staff", id: u.id }, u.schoolId, "students.created", groupId, { count: created.length });
  revalidatePath(`/irakasle/taldeak/${groupId}`);
  return { ok: `${created.length} ikasle sortuta.`, data: created };
}

/** Ikastetxeko ikasle bat (beste talde/ikasturte batekoa) talde honetan matrikulatu. */
export async function enrollExisting(_: ActionState, form: FormData): Promise<ActionState> {
  const u = await requireSchoolStaff();
  const p = z.object({ groupId: z.string(), code: z.string().trim().toUpperCase().min(3) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Kodea falta da." };
  if (!(await canAccessGroup(u, p.data.groupId))) return { error: "Ez dago baimenik." };
  const group = await db.query.groups.findFirst({ where: eq(schema.groups.id, p.data.groupId) });
  const st = await db.query.students.findFirst({
    where: and(eq(schema.students.code, p.data.code), eq(schema.students.schoolId, u.schoolId), isNull(schema.students.deletedAt)),
  });
  if (!group || !st) return { error: "Ez da ikasle hori aurkitu ikastetxe honetan." };
  const existing = await db.query.enrollments.findFirst({
    where: and(eq(schema.enrollments.studentId, st.id), eq(schema.enrollments.schoolYearId, group.schoolYearId)),
  });
  if (existing) {
    if (existing.groupId === group.id) return { error: "Ikaslea talde honetan dago jada." };
    // Taldez aldatzea ikasturte berean: zuzendaritzak bakarrik
    if (u.role !== "DIRECTOR") return { error: "Ikaslea beste talde batean dago ikasturte honetan. Zuzendaritzak alda dezake." };
    await db.update(schema.enrollments).set({ groupId: group.id }).where(eq(schema.enrollments.id, existing.id));
  } else {
    await db.insert(schema.enrollments).values({ studentId: st.id, groupId: group.id, schoolYearId: group.schoolYearId });
  }
  if (!st.active) await db.update(schema.students).set({ active: true, leftAt: null }).where(eq(schema.students.id, st.id));
  await audit({ kind: "staff", id: u.id }, u.schoolId, "student.enrolled", st.id, { groupId: group.id });
  revalidatePath(`/irakasle/taldeak/${group.id}`);
  return { ok: `${st.code} talde honetan matrikulatuta.` };
}

export async function resetPin(_: ActionState<NewCredential[]>, form: FormData): Promise<ActionState<NewCredential[]>> {
  const u = await requireSchoolStaff();
  const studentId = String(form.get("studentId"));
  if (!(await canAccessStudent(u, studentId))) return { error: "Ez dago baimenik." };
  const pin = generatePin();
  const [st] = await db.update(schema.students).set({ pinHash: await hashSecret(pin), pinEnc: encryptPin(pin) }).where(eq(schema.students.id, studentId)).returning();
  await db.delete(schema.sessions).where(eq(schema.sessions.studentId, studentId));
  await audit({ kind: "staff", id: u.id }, u.schoolId, "student.pin.reset", studentId);
  return { ok: "PIN berria sortuta.", data: [{ code: st.code, pin }] };
}

export async function updateStudentSettings(form: FormData) {
  const u = await requireSchoolStaff();
  const studentId = String(form.get("studentId"));
  if (!(await canAccessStudent(u, studentId))) throw new Error("Ez dago baimenik.");
  await db
    .update(schema.students)
    .set({ extraTime: form.get("extraTime") === "on", largeText: form.get("largeText") === "on" })
    .where(eq(schema.students.id, studentId));
  await audit({ kind: "staff", id: u.id }, u.schoolId, "student.settings", studentId);
  revalidatePath(`/irakasle/ikasleak/${studentId}`);
}

/** Ikaslea ikastetxetik joan da (edo itzuli da). Datuak EZ dira ezabatzen. */
export async function setStudentActive(form: FormData) {
  const u = await directorOnly();
  const studentId = String(form.get("studentId"));
  const active = form.get("active") === "true";
  if (!(await canAccessStudent(u, studentId))) throw new Error("Ez dago baimenik.");
  await db.update(schema.students).set({ active, leftAt: active ? null : new Date() }).where(eq(schema.students.id, studentId));
  if (!active) await db.delete(schema.sessions).where(eq(schema.sessions.studentId, studentId));
  await audit({ kind: "staff", id: u.id }, u.schoolId, active ? "student.reactivated" : "student.left", studentId);
  revalidatePath(`/irakasle/ikasleak/${studentId}`);
}

// ---------------- Proba-saioak ----------------
export async function openSession(_: ActionState, form: FormData): Promise<ActionState> {
  const u = await requireSchoolStaff();
  const p = z.object({ groupId: z.string(), testId: z.string(), phase: z.enum(["INITIAL", "POST"]) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Aukeratu taldea, proba eta fasea." };
  const { groupId, testId, phase } = p.data;
  if (!(await canAccessGroup(u, groupId))) return { error: "Ez dago baimenik." };
  const group = await db.query.groups.findFirst({ where: eq(schema.groups.id, groupId), with: { schoolYear: true } });
  const test = await db.query.tests.findFirst({ where: eq(schema.tests.id, testId) });
  if (!group || !test || !test.active) return { error: "Proba ez dago erabilgarri." };
  if (test.schoolId && test.schoolId !== u.schoolId) return { error: "Ez dago baimenik." };
  if (test.stage !== group.stage || (test.grade !== null && test.grade !== group.grade))
    return { error: "Proba hau ez dagokio talde honen mailari." };
  if (group.schoolYear.startYear !== currentStartYear()) return { error: "Uneko ikasturteko taldeetan bakarrik ireki daitezke saioak." };
  // Bertsio baliokideak: hasierakoan A, ondorengoan B (galderak gogoratzeagatiko hobekuntza saihesteko)
  // B bertsiorik ez badago, A erabiltzen da (orduan ondorengo hobekuntza kontu handiz interpretatu behar da)
  const hasB = await db.query.testForms.findFirst({
    where: and(eq(schema.testForms.testId, testId), eq(schema.testForms.version, "B")),
  });
  const version = phase === "INITIAL" || !hasB ? "A" : "B";
  const paperMode = form.get("paperMode") === "on";
  const [s] = await db.insert(schema.testSessions).values({ groupId, testId, phase, version, openedById: u.id, paperMode }).returning();
  await audit({ kind: "staff", id: u.id }, u.schoolId, "session.opened", s.id);
  revalidatePath("/irakasle/saioak");
  return {
    ok: hasB || phase === "INITIAL"
      ? "Saioa irekita. Taldeko ikasleek orain egin dezakete proba."
      : "Saioa irekita. Proba honek bertsio bakarra du: ondorengo proban testu bera erabiliko da.",
  };
}

async function sessionForStaff(sessionId: string) {
  const u = await requireSchoolStaff();
  const s = await db.query.testSessions.findFirst({ where: eq(schema.testSessions.id, sessionId) });
  if (!s || !(await canAccessGroup(u, s.groupId))) throw new Error("Ez dago baimenik.");
  return { u, s };
}

export async function closeSession(form: FormData) {
  const { u, s } = await sessionForStaff(String(form.get("sessionId")));
  const reopen = form.get("reopen") === "1";
  await db.update(schema.testSessions).set({ closedAt: reopen ? null : new Date() }).where(eq(schema.testSessions.id, s.id));
  // Saioa ixtean, amaitu gabeko saiakerak bidalitzat hartzen dira (erantzundakoa gordeta dago)
  if (!reopen) {
    const open = await db.query.attempts.findMany({
      where: and(eq(schema.attempts.sessionId, s.id), eq(schema.attempts.status, "IN_PROGRESS")),
    });
    for (const a of open) await finalizeAttempt(a.id);
  }
  await audit({ kind: "staff", id: u.id }, u.schoolId, reopen ? "session.reopened" : "session.closed", s.id);
  revalidatePath(`/irakasle/saioak/${s.id}`);
  revalidatePath("/irakasle/saioak");
}

/** Saiakera bat behin betiko ezabatu (adib. irakasleek probatzeko egindakoak). Erantzunak ere ezabatzen dira. */
export async function deleteAttempt(form: FormData) {
  const attemptId = String(form.get("attemptId"));
  const a = await db.query.attempts.findFirst({ where: eq(schema.attempts.id, attemptId) });
  if (!a) throw new Error("Ez da aurkitu.");
  const { u } = await sessionForStaff(a.sessionId);
  if (form.get("confirm") !== "EZABATU") throw new Error("Berretsi behar da.");
  await db.transaction(async (tx) => {
    await tx.delete(schema.answers).where(eq(schema.answers.attemptId, a.id));
    await tx.delete(schema.attempts).where(eq(schema.attempts.id, a.id));
  });
  await audit({ kind: "staff", id: u.id }, u.schoolId, "attempt.deleted", a.id, { studentId: a.studentId, sessionId: a.sessionId, status: a.status });
  revalidatePath(`/irakasle/saioak/${a.sessionId}`);
  revalidatePath("/irakasle/saioak");
}

/** Ikasle batek proba berriro egin dezan baimendu (aurreko erantzunak mantentzen dira, editagarri). */
export async function allowRetake(form: FormData) {
  const attemptId = String(form.get("attemptId"));
  const a = await db.query.attempts.findFirst({ where: eq(schema.attempts.id, attemptId) });
  if (!a) throw new Error("Ez da aurkitu.");
  const { u } = await sessionForStaff(a.sessionId);
  await db.update(schema.attempts).set({ status: "IN_PROGRESS", submittedAt: null, gradedAt: null }).where(eq(schema.attempts.id, a.id));
  await audit({ kind: "staff", id: u.id }, u.schoolId, "attempt.retake", a.id);
  revalidatePath(`/irakasle/saioak/${a.sessionId}`);
}

// ---------------- Zuzenketa ----------------
export async function saveGrades(_: ActionState, form: FormData): Promise<ActionState> {
  const sessionId = String(form.get("sessionId"));
  const { u } = await sessionForStaff(sessionId);
  const answerIds = form.getAll("answerId").map(String);
  if (!answerIds.length) return { error: "Ez dago zuzentzekorik." };
  const rows = await db
    .select({ id: schema.answers.id, attemptId: schema.answers.attemptId, sessionId: schema.attempts.sessionId, maxScore: schema.questions.maxScore })
    .from(schema.answers)
    .innerJoin(schema.attempts, eq(schema.attempts.id, schema.answers.attemptId))
    .innerJoin(schema.questions, eq(schema.questions.id, schema.answers.questionId))
    .where(inArray(schema.answers.id, answerIds));
  if (rows.some((r) => r.sessionId !== sessionId)) return { error: "Ez dago baimenik." };
  let n = 0;
  for (const r of rows) {
    const raw = form.get(`score_${r.id}`);
    if (raw === null || raw === "") continue;
    const score = z.coerce.number().int().min(0).max(r.maxScore).parse(raw);
    await db
      .update(schema.answers)
      .set({
        teacherScore: score,
        comment: String(form.get(`comment_${r.id}`) ?? "").slice(0, 1000) || null,
        writingNote: String(form.get(`writing_${r.id}`) ?? "").slice(0, 500) || null,
        gradedById: u.id,
        gradedAt: new Date(),
      })
      .where(eq(schema.answers.id, r.id));
    n++;
  }
  for (const attemptId of new Set(rows.map((r) => r.attemptId))) await refreshGradedStatus(attemptId);
  await audit({ kind: "staff", id: u.id }, u.schoolId, "answers.graded", sessionId, { count: n });
  revalidatePath(`/irakasle/saioak/${sessionId}`);
  return { ok: `${n} erantzun zuzenduta.` };
}

// ---------------- Esku-hartzeak ----------------
export async function createIntervention(_: ActionState, form: FormData): Promise<ActionState> {
  const u = await requireSchoolStaff();
  const p = z
    .object({
      groupId: z.string(),
      strategy: z.string().trim().min(3).max(300),
      dimension: z.enum(DIMENSIONS).or(z.literal("")).optional(),
      mode: z.enum(["INDIVIDUAL", "SMALL_GROUP", "WHOLE_CLASS"]),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).optional(),
      sessionCount: z.coerce.number().int().min(0).max(500).optional(),
      notes: z.string().max(2000).optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Bete derrigorrezko eremuak (estrategia, modua, hasiera-data)." };
  const d = p.data;
  if (!(await canAccessGroup(u, d.groupId))) return { error: "Ez dago baimenik." };
  const group = await db.query.groups.findFirst({ where: eq(schema.groups.id, d.groupId) });
  const studentIds = form.getAll("studentIds").map(String);
  if (d.mode !== "WHOLE_CLASS" && !studentIds.length) return { error: "Aukeratu gutxienez ikasle bat." };
  const enrolled = await db.query.enrollments.findMany({ where: eq(schema.enrollments.groupId, d.groupId) });
  const allowed = new Set(enrolled.map((e) => e.studentId));
  const ids = d.mode === "WHOLE_CLASS" ? [...allowed] : studentIds.filter((id) => allowed.has(id));
  await db.transaction(async (tx) => {
    const [iv] = await tx
      .insert(schema.interventions)
      .values({
        schoolId: u.schoolId,
        schoolYearId: group!.schoolYearId,
        groupId: d.groupId,
        createdById: u.id,
        strategy: d.strategy,
        dimension: d.dimension ? d.dimension : null,
        mode: d.mode,
        startDate: new Date(d.startDate),
        endDate: d.endDate ? new Date(d.endDate) : null,
        sessionCount: d.sessionCount ?? null,
        notes: d.notes || null,
      })
      .returning();
    if (ids.length) await tx.insert(schema.interventionStudents).values(ids.map((studentId) => ({ interventionId: iv.id, studentId })));
  });
  await audit({ kind: "staff", id: u.id }, u.schoolId, "intervention.created", d.groupId, { students: ids.length });
  revalidatePath("/irakasle/esku-hartzeak");
  return { ok: "Esku-hartzea erregistratuta." };
}

// ---------------- Irakasleak eta gonbidapenak ----------------
export async function createInvitation(_: ActionState<string>, form: FormData): Promise<ActionState<string>> {
  const u = await directorOnly();
  const p = z
    .object({ email: z.string().trim().toLowerCase().email("Helbide okerra."), role: z.enum(["TEACHER", "DIRECTOR"]) })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.errors[0].message };
  if (await db.query.staffUsers.findFirst({ where: eq(schema.staffUsers.email, p.data.email) }))
    return { error: "Helbide horrekin kontu bat badago jada." };
  const { createInvitationLink } = await import("@/lib/invitations");
  const link = await createInvitationLink({ schoolId: u.schoolId, role: p.data.role, email: p.data.email, createdById: u.id });
  await audit({ kind: "staff", id: u.id }, u.schoolId, "invitation.created", p.data.email, { role: p.data.role });
  revalidatePath("/irakasle/ikastetxea");
  return { ok: "Gonbidapena sortuta (erabilera bakarrekoa). Bidali esteka hau irakasleari:", data: link };
}

export async function setStaffActive(form: FormData) {
  const u = await directorOnly();
  const id = String(form.get("staffUserId"));
  const active = form.get("active") === "true";
  if (id === u.id) throw new Error("Ezin duzu zure burua desaktibatu.");
  const t = await db.query.staffUsers.findFirst({ where: eq(schema.staffUsers.id, id) });
  if (!t || t.schoolId !== u.schoolId) throw new Error("Ez dago baimenik.");
  await db.update(schema.staffUsers).set({ active }).where(eq(schema.staffUsers.id, id));
  if (!active) await db.delete(schema.sessions).where(eq(schema.sessions.staffUserId, id));
  await audit({ kind: "staff", id: u.id }, u.schoolId, active ? "staff.activated" : "staff.deactivated", id);
  revalidatePath("/irakasle/ikastetxea");
}

// ---------------- Mailaz igotzea ----------------
/**
 * Aurreko ikasturteko talde baten ikasleak uneko ikasturtera pasatzen ditu.
 * Ikasle bakoitzeko erabakia: "promote" (maila +1), "repeat" (maila bera), "leave" (ikastetxetik joan da).
 */
export async function promoteGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const u = await directorOnly();
  const fromGroupId = String(form.get("fromGroupId"));
  if (!(await canAccessGroup(u, fromGroupId))) return { error: "Ez dago baimenik." };
  const from = await db.query.groups.findFirst({ where: eq(schema.groups.id, fromGroupId), with: { schoolYear: true, enrollments: true } });
  if (!from) return { error: "Taldea ez da aurkitu." };
  const toYear = from.schoolYear.startYear + 1;
  const toYearId = await ensureSchoolYear(u.schoolId, toYear);

  const target = (decision: "promote" | "repeat") => {
    if (decision === "repeat") return { stage: from.stage, grade: from.grade };
    if (from.stage === "LH" && from.grade === 6) return u.school.type === "LH" ? null : { stage: "DBH" as const, grade: 1 };
    if (from.stage === "DBH" && from.grade === 4) return null; // DBH amaituta
    return { stage: from.stage, grade: from.grade + 1 };
  };
  const groupCache = new Map<string, string>();
  const getGroup = async (stage: "LH" | "DBH", grade: number) => {
    const key = `${stage}${grade}`;
    if (groupCache.has(key)) return groupCache.get(key)!;
    await db
      .insert(schema.groups)
      .values({ schoolId: u.schoolId, schoolYearId: toYearId, stage, grade, letter: from.letter })
      .onConflictDoNothing();
    const g = await db.query.groups.findFirst({
      where: and(
        eq(schema.groups.schoolYearId, toYearId),
        eq(schema.groups.stage, stage),
        eq(schema.groups.grade, grade),
        eq(schema.groups.letter, from.letter),
      ),
    });
    groupCache.set(key, g!.id);
    return g!.id;
  };

  let moved = 0, left = 0, skipped = 0;
  for (const e of from.enrollments) {
    const decision = String(form.get(`d_${e.studentId}`) ?? "promote") as "promote" | "repeat" | "leave";
    const already = await db.query.enrollments.findFirst({
      where: and(eq(schema.enrollments.studentId, e.studentId), eq(schema.enrollments.schoolYearId, toYearId)),
    });
    if (already) { skipped++; continue; }
    const t = decision === "leave" ? null : target(decision);
    if (!t) {
      await db.update(schema.students).set({ active: false, leftAt: new Date() }).where(eq(schema.students.id, e.studentId));
      left++;
      continue;
    }
    const gid = await getGroup(t.stage, t.grade);
    await db.insert(schema.enrollments).values({ studentId: e.studentId, groupId: gid, schoolYearId: toYearId, repeating: decision === "repeat" });
    moved++;
  }
  await audit({ kind: "staff", id: u.id }, u.schoolId, "group.promoted", fromGroupId, { moved, left, skipped });
  revalidatePath("/irakasle", "layout");
  return { ok: `${moved} ikasle ikasturte berrira pasatuta, ${left} ikastetxetik joanda, ${skipped} lehendik matrikulatuta.` };
}

const LABEL_MAX = 20;

/** Taldeko ikasleen etiketak gorde (adib. inizialak). Irakasleek eta zuzendaritzak. */
export async function saveLabels(_: ActionState, form: FormData): Promise<ActionState> {
  const u = await requireSchoolStaff();
  const groupId = String(form.get("groupId"));
  if (!(await canAccessGroup(u, groupId))) return { error: "Ez dago baimenik." };
  const enr = await db.query.enrollments.findMany({ where: eq(schema.enrollments.groupId, groupId) });
  const allowed = new Set(enr.map((e) => e.studentId));
  let changed = 0;
  for (const [k, v] of form.entries()) {
    if (!k.startsWith("label_")) continue;
    const studentId = k.slice(6);
    if (!allowed.has(studentId)) continue;
    const label = String(v).trim().replace(/\s+/g, " ").slice(0, LABEL_MAX) || null;
    const res = await db
      .update(schema.students)
      .set({ label })
      .where(and(eq(schema.students.id, studentId), eq(schema.students.schoolId, u.schoolId)))
      .returning({ id: schema.students.id });
    changed += res.length;
  }
  await audit({ kind: "staff", id: u.id }, u.schoolId, "students.labels", groupId, { count: changed });
  revalidatePath(`/irakasle/taldeak/${groupId}`);
  revalidatePath(`/irakasle/taldeak/${groupId}/kodeak`);
  return { ok: "Etiketak gordeta." };
}

/** Zuzendaritza: PIN berriak sortu taldeko ikasleentzat (gordeta ez daudenentzat, edo guztientzat). */
export async function regenerateGroupPins(_: ActionState, form: FormData): Promise<ActionState> {
  const u = await directorOnly();
  const groupId = String(form.get("groupId"));
  const all = form.get("scope") === "all";
  if (!(await canAccessGroup(u, groupId))) return { error: "Ez dago baimenik." };
  if (!encryptPin("000000")) return { error: "PINak gordetzeko PIN_KEY konfiguratu behar da zerbitzarian." };
  const enr = await db
    .select({ id: schema.students.id, pinEnc: schema.students.pinEnc })
    .from(schema.enrollments)
    .innerJoin(schema.students, eq(schema.students.id, schema.enrollments.studentId))
    .where(and(eq(schema.enrollments.groupId, groupId), eq(schema.students.schoolId, u.schoolId), isNull(schema.students.deletedAt)));
  const targets = enr.filter((s) => all || !s.pinEnc);
  for (const s of targets) {
    const pin = generatePin();
    await db.update(schema.students).set({ pinHash: await hashSecret(pin), pinEnc: encryptPin(pin) }).where(eq(schema.students.id, s.id));
    await db.delete(schema.sessions).where(eq(schema.sessions.studentId, s.id));
  }
  await audit({ kind: "staff", id: u.id }, u.schoolId, "students.pins.regenerated", groupId, { count: targets.length, all });
  revalidatePath(`/irakasle/taldeak/${groupId}/kodeak`);
  return { ok: `${targets.length} PIN berri sortuta.` };
}

/** Zuzendaritza: ikasleek beren emaitzak ikusten dituzten ala ez. */
export async function setShowStudentResults(form: FormData) {
  const u = await directorOnly();
  const show = form.get("show") === "1";
  await db.update(schema.schools).set({ showStudentResults: show }).where(eq(schema.schools.id, u.schoolId));
  await audit({ kind: "staff", id: u.id }, u.schoolId, "school.showStudentResults", u.schoolId, { show });
  revalidatePath("/irakasle/ikastetxea");
}
