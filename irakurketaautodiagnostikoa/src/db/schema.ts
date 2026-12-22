// Irakurketa Autodiagnostikoa — datu-eredua (Drizzle ORM + PostgreSQL)
//
// ARAU NAGUSIAK
// - Produkzioan migrazioak "npm run db:migrate" bidez bakarrik (SQL fitxategiak, ez-suntsitzaileak).
//   Inoiz ez "drizzle-kit push" produkzioan, eta inoiz ez taulak ezabatu.
// - Ez da izen-abizenik gordetzen: ikasleak kode iraunkor eta ausazko baten bidez identifikatzen dira.
// - Ezabatzeak "bigunak" dira (deletedAt), datuak berreskuratu ahal izateko.

import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const schoolType = pgEnum("school_type", ["LH", "DBH", "IPI"]);
export const schoolStatus = pgEnum("school_status", ["PENDING", "ACTIVE", "SUSPENDED"]);
export const schoolOwnership = pgEnum("school_ownership", ["PUBLIKOA", "ITUNPEKOA", "PRIBATUA"]);
export const staffRole = pgEnum("staff_role", ["ADMIN", "DIRECTOR", "TEACHER"]);
export const stage = pgEnum("stage", ["LH", "DBH"]);
export const dimension = pgEnum("dimension", [
  "LITERALA",
  "GLOBALA",
  "INFERENTZIALA",
  "KRITIKOA",
  "FONETIKA",
  "FONOLOGIA",
  "IZENDAPENA",
  "JARIOA",
]);
export const questionType = pgEnum("question_type", ["SINGLE_CHOICE", "OPEN"]);
export const phase = pgEnum("phase", ["INITIAL", "POST"]);
export const formVersion = pgEnum("form_version", ["A", "B"]);
export const attemptStatus = pgEnum("attempt_status", ["IN_PROGRESS", "SUBMITTED", "GRADED"]);
export const interventionMode = pgEnum("intervention_mode", ["INDIVIDUAL", "SMALL_GROUP", "WHOLE_CLASS"]);

export const schools = pgTable("schools", {
  id: id(),
  code: text("code").notNull().unique(), // kode ofiziala TESTU gisa (hasierako zeroak mantentzeko)
  name: text("name").notNull(),
  type: schoolType("type").notNull(),
  ownership: schoolOwnership("ownership"),
  territory: text("territory"),
  municipality: text("municipality"),
  status: schoolStatus("status").notNull().default("PENDING"),
  privacyText: text("privacy_text"),
  // Ikasleek beren emaitzak ikusten dituzten ala ez (zuzendaritzak erabakitzen du)
  showStudentResults: boolean("show_student_results").notNull().default(false),
  createdAt: createdAt(),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const staffUsers = pgTable(
  "staff_users",
  {
    id: id(),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: staffRole("role").notNull(),
    schoolId: text("school_id").references(() => schools.id),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("staff_school_idx").on(t.schoolId)],
);

export const invitations = pgTable(
  "invitations",
  {
    id: id(),
    schoolId: text("school_id")
      .notNull()
      .references(() => schools.id),
    email: text("email"), // null = gonbidatuak berak idazten du bere helbidea (administratzaileak sortutako alta-estekak)
    role: staffRole("role").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdById: text("created_by_id")
      .notNull()
      .references(() => staffUsers.id),
    createdAt: createdAt(),
  },
  (t) => [index("inv_school_idx").on(t.schoolId)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    tokenHash: text("token_hash").notNull().unique(),
    staffUserId: text("staff_user_id").references(() => staffUsers.id, { onDelete: "cascade" }),
    studentId: text("student_id").references(() => students.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sess_staff_idx").on(t.staffUserId), index("sess_student_idx").on(t.studentId)],
);

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: id(),
    key: text("key").notNull(),
    ip: text("ip"),
    success: boolean("success").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("login_key_idx").on(t.key, t.createdAt), index("login_ip_idx").on(t.ip, t.createdAt)],
);

export const schoolYears = pgTable(
  "school_years",
  {
    id: id(),
    schoolId: text("school_id")
      .notNull()
      .references(() => schools.id),
    startYear: integer("start_year").notNull(), // 2026 → "2026-27"
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("sy_school_year_uq").on(t.schoolId, t.startYear)],
);

export const groups = pgTable(
  "groups",
  {
    id: id(),
    schoolId: text("school_id")
      .notNull()
      .references(() => schools.id),
    schoolYearId: text("school_year_id")
      .notNull()
      .references(() => schoolYears.id),
    stage: stage("stage").notNull(),
    grade: integer("grade").notNull(),
    letter: text("letter").notNull().default("A"),
    createdAt: createdAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("group_uq").on(t.schoolYearId, t.stage, t.grade, t.letter),
    index("group_school_idx").on(t.schoolId),
  ],
);

export const teacherAssignments = pgTable(
  "teacher_assignments",
  {
    id: id(),
    staffUserId: text("staff_user_id")
      .notNull()
      .references(() => staffUsers.id),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("ta_uq").on(t.staffUserId, t.groupId)],
);

export const students = pgTable(
  "students",
  {
    id: id(),
    schoolId: text("school_id")
      .notNull()
      .references(() => schools.id),
    code: text("code").notNull().unique(), // iraunkorra: <ikastetxe-kodea>-XXXXX
    pinHash: text("pin_hash").notNull(),
    // PINa zifratuta (AES-256-GCM, PIN_KEY ingurune-aldagaia): zuzendaritzak txartelak berriz inprimatzeko
    pinEnc: text("pin_enc"),
    // Ikastetxeak jarritako etiketa aukerakoa (adib. inizialak). Ez da izen osoa gordetzeko.
    label: text("label"),
    active: boolean("active").notNull().default(true),
    leftAt: timestamp("left_at", { withTimezone: true }),
    extraTime: boolean("extra_time").notNull().default(false),
    largeText: boolean("large_text").notNull().default(false),
    legacyCode: text("legacy_code"),
    createdAt: createdAt(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("student_school_idx").on(t.schoolId)],
);

export const enrollments = pgTable(
  "enrollments",
  {
    id: id(),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id),
    schoolYearId: text("school_year_id")
      .notNull()
      .references(() => schoolYears.id),
    repeating: boolean("repeating").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("enr_student_year_uq").on(t.studentId, t.schoolYearId),
    index("enr_group_idx").on(t.groupId),
  ],
);

export const tests = pgTable("tests", {
  id: id(),
  title: text("title").notNull(),
  description: text("description"),
  stage: stage("stage").notNull(),
  grade: integer("grade"), // null = etapako maila guztietarako
  language: text("language").notNull().default("eu"),
  // IRAKURMENA (irakurriaren ulermena) | ENTZUMENA (entzunaren ulermena: testua transkripzioa da, ikasleari ez zaio erakusten)
  skill: text("skill").notNull().default("IRAKURMENA"),
  active: boolean("active").notNull().default(true),
  schoolId: text("school_id").references(() => schools.id), // null = plataforma osorako
  createdAt: createdAt(),
});

export const testForms = pgTable(
  "test_forms",
  {
    id: id(),
    testId: text("test_id")
      .notNull()
      .references(() => tests.id, { onDelete: "cascade" }),
    version: formVersion("version").notNull(),
  },
  (t) => [uniqueIndex("form_uq").on(t.testId, t.version)],
);

export const passages = pgTable("passages", {
  id: id(),
  formId: text("form_id")
    .notNull()
    .references(() => testForms.id, { onDelete: "cascade" }),
  order: integer("order").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
});

export type Option = { id: string; text: string };
export type RubricLevels = Partial<{ "3": string; "2": string; "1": string; "0": string }>;

export const questions = pgTable("questions", {
  id: id(),
  formId: text("form_id")
    .notNull()
    .references(() => testForms.id, { onDelete: "cascade" }),
  passageId: text("passage_id").references(() => passages.id),
  order: integer("order").notNull(),
  type: questionType("type").notNull(),
  dimension: dimension("dimension").notNull(),
  prompt: text("prompt").notNull(),
  options: jsonb("options").$type<Option[]>(),
  correctOptionId: text("correct_option_id"),
  rubric: jsonb("rubric").$type<RubricLevels>(),
  // Galdera irekien puntuazio maximoa: 3 (0-3 errubrika, lehenetsia) edo 1 (zuzena/okerra), 2…
  maxScore: integer("max_score").notNull().default(3),
  modelAnswers: jsonb("model_answers").$type<RubricLevels>(),
});

export const testSessions = pgTable(
  "test_sessions",
  {
    id: id(),
    groupId: text("group_id")
      .notNull()
      .references(() => groups.id),
    testId: text("test_id")
      .notNull()
      .references(() => tests.id),
    phase: phase("phase").notNull(),
    version: formVersion("version").notNull(),
    openedById: text("opened_by_id")
      .notNull()
      .references(() => staffUsers.id),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    // Paperean egindako proba ordenagailura pasatzeko: ikasleari ez zaio testua erakusten, galderak bakarrik
    paperMode: boolean("paper_mode").notNull().default(false),
  },
  (t) => [index("ts_group_idx").on(t.groupId)],
);

export const attempts = pgTable(
  "attempts",
  {
    id: id(),
    sessionId: text("session_id")
      .notNull()
      .references(() => testSessions.id),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id),
    enrollmentId: text("enrollment_id")
      .notNull()
      .references(() => enrollments.id),
    status: attemptStatus("status").notNull().default("IN_PROGRESS"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("attempt_uq").on(t.sessionId, t.studentId), index("attempt_student_idx").on(t.studentId)],
);

export const answers = pgTable(
  "answers",
  {
    id: id(),
    attemptId: text("attempt_id")
      .notNull()
      .references(() => attempts.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id),
    selectedOptionId: text("selected_option_id"),
    text: text("text"),
    autoScore: real("auto_score"),
    teacherScore: integer("teacher_score"),
    aiSuggestedScore: integer("ai_suggested_score"),
    comment: text("comment"),
    writingNote: text("writing_note"), // idazmen-oharra; EZ du ulermen-notan eraginik
    gradedById: text("graded_by_id"),
    gradedAt: timestamp("graded_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [uniqueIndex("answer_uq").on(t.attemptId, t.questionId)],
);

export const interventions = pgTable(
  "interventions",
  {
    id: id(),
    schoolId: text("school_id")
      .notNull()
      .references(() => schools.id),
    schoolYearId: text("school_year_id")
      .notNull()
      .references(() => schoolYears.id),
    groupId: text("group_id").references(() => groups.id),
    createdById: text("created_by_id")
      .notNull()
      .references(() => staffUsers.id),
    strategy: text("strategy").notNull(),
    dimension: dimension("dimension"),
    mode: interventionMode("mode").notNull(),
    startDate: timestamp("start_date", { withTimezone: true }).notNull(),
    endDate: timestamp("end_date", { withTimezone: true }),
    sessionCount: integer("session_count"),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [index("int_school_idx").on(t.schoolId)],
);

export const interventionStudents = pgTable(
  "intervention_students",
  {
    interventionId: text("intervention_id")
      .notNull()
      .references(() => interventions.id, { onDelete: "cascade" }),
    studentId: text("student_id")
      .notNull()
      .references(() => students.id),
  },
  (t) => [primaryKey({ columns: [t.interventionId, t.studentId] })],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    actorType: text("actor_type").notNull(), // STAFF | STUDENT | SYSTEM
    actorId: text("actor_id"),
    schoolId: text("school_id").references(() => schools.id),
    action: text("action").notNull(),
    target: text("target"),
    meta: jsonb("meta"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_school_idx").on(t.schoolId, t.createdAt)],
);

// --- Erlazioak (kontsulta habiaratuetarako) ---
export const schoolsRelations = relations(schools, ({ many }) => ({
  staff: many(staffUsers),
  schoolYears: many(schoolYears),
  groups: many(groups),
  students: many(students),
}));
export const staffRelations = relations(staffUsers, ({ one, many }) => ({
  school: one(schools, { fields: [staffUsers.schoolId], references: [schools.id] }),
  assignments: many(teacherAssignments),
}));
export const schoolYearRelations = relations(schoolYears, ({ one, many }) => ({
  school: one(schools, { fields: [schoolYears.schoolId], references: [schools.id] }),
  groups: many(groups),
}));
export const groupRelations = relations(groups, ({ one, many }) => ({
  school: one(schools, { fields: [groups.schoolId], references: [schools.id] }),
  schoolYear: one(schoolYears, { fields: [groups.schoolYearId], references: [schoolYears.id] }),
  enrollments: many(enrollments),
  assignments: many(teacherAssignments),
  testSessions: many(testSessions),
}));
export const assignmentRelations = relations(teacherAssignments, ({ one }) => ({
  staffUser: one(staffUsers, { fields: [teacherAssignments.staffUserId], references: [staffUsers.id] }),
  group: one(groups, { fields: [teacherAssignments.groupId], references: [groups.id] }),
}));
export const studentRelations = relations(students, ({ one, many }) => ({
  school: one(schools, { fields: [students.schoolId], references: [schools.id] }),
  enrollments: many(enrollments),
  attempts: many(attempts),
}));
export const enrollmentRelations = relations(enrollments, ({ one, many }) => ({
  student: one(students, { fields: [enrollments.studentId], references: [students.id] }),
  group: one(groups, { fields: [enrollments.groupId], references: [groups.id] }),
  schoolYear: one(schoolYears, { fields: [enrollments.schoolYearId], references: [schoolYears.id] }),
  attempts: many(attempts),
}));
export const testRelations = relations(tests, ({ many }) => ({
  forms: many(testForms),
  sessions: many(testSessions),
}));
export const formRelations = relations(testForms, ({ one, many }) => ({
  test: one(tests, { fields: [testForms.testId], references: [tests.id] }),
  passages: many(passages),
  questions: many(questions),
}));
export const passageRelations = relations(passages, ({ one, many }) => ({
  form: one(testForms, { fields: [passages.formId], references: [testForms.id] }),
  questions: many(questions),
}));
export const questionRelations = relations(questions, ({ one }) => ({
  form: one(testForms, { fields: [questions.formId], references: [testForms.id] }),
  passage: one(passages, { fields: [questions.passageId], references: [passages.id] }),
}));
export const testSessionRelations = relations(testSessions, ({ one, many }) => ({
  group: one(groups, { fields: [testSessions.groupId], references: [groups.id] }),
  test: one(tests, { fields: [testSessions.testId], references: [tests.id] }),
  openedBy: one(staffUsers, { fields: [testSessions.openedById], references: [staffUsers.id] }),
  attempts: many(attempts),
}));
export const attemptRelations = relations(attempts, ({ one, many }) => ({
  session: one(testSessions, { fields: [attempts.sessionId], references: [testSessions.id] }),
  student: one(students, { fields: [attempts.studentId], references: [students.id] }),
  enrollment: one(enrollments, { fields: [attempts.enrollmentId], references: [enrollments.id] }),
  answers: many(answers),
}));
export const answerRelations = relations(answers, ({ one }) => ({
  attempt: one(attempts, { fields: [answers.attemptId], references: [attempts.id] }),
  question: one(questions, { fields: [answers.questionId], references: [questions.id] }),
}));
export const interventionRelations = relations(interventions, ({ one, many }) => ({
  group: one(groups, { fields: [interventions.groupId], references: [groups.id] }),
  createdBy: one(staffUsers, { fields: [interventions.createdById], references: [staffUsers.id] }),
  students: many(interventionStudents),
}));
export const interventionStudentRelations = relations(interventionStudents, ({ one }) => ({
  intervention: one(interventions, { fields: [interventionStudents.interventionId], references: [interventions.id] }),
  student: one(students, { fields: [interventionStudents.studentId], references: [students.id] }),
}));
