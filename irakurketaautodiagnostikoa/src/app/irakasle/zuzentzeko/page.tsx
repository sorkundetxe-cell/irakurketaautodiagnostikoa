import Link from "next/link";
import { testLabel } from "@/lib/labels";
import { and, count, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { Empty } from "@/components/ui";
import { accessibleGroupIds } from "@/lib/access";
import { requireSchoolStaff } from "@/lib/auth";
import { groupName, PHASE_LABEL } from "@/lib/labels";

export default async function Page() {
  const u = await requireSchoolStaff();
  const ids = await accessibleGroupIds(u);
  const rows = ids.length
    ? await db
        .select({ sessionId: schema.testSessions.id, n: count() })
        .from(schema.attempts)
        .innerJoin(schema.testSessions, eq(schema.testSessions.id, schema.attempts.sessionId))
        .where(and(inArray(schema.testSessions.groupId, ids), eq(schema.attempts.status, "SUBMITTED")))
        .groupBy(schema.testSessions.id)
    : [];
  const sessions = rows.length
    ? await db.query.testSessions.findMany({ where: inArray(schema.testSessions.id, rows.map((r) => r.sessionId)), with: { group: true, test: true } })
    : [];
  const n = new Map(rows.map((r) => [r.sessionId, r.n]));
  return (
    <>
      <h1 className="h1">Zuzentzeko zain</h1>
      {sessions.length === 0 ? (
        <Empty>Ez dago zuzentzeko probarik. 🎉</Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {sessions.map((s) => (
            <Link key={s.id} href={`/irakasle/saioak/${s.id}/zuzendu`} className="card hover:border-brand-500">
              <div className="font-semibold">{testLabel(s.test)} · {groupName(s.group)}</div>
              <div className="muted">{PHASE_LABEL[s.phase]} · {s.openedAt.toLocaleDateString("eu-ES")}</div>
              <div className="mt-2 text-sm font-semibold text-amber-700">{n.get(s.id)} proba zuzentzeko</div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
