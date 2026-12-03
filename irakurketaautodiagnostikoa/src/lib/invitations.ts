import "server-only";
import { headers } from "next/headers";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { randomToken, sha256 } from "./codes";

const NO_EXPIRY = new Date("2100-01-01T00:00:00Z");

/** Gonbidapen-esteka bat sortzen du. email null bada, gonbidatuak bere helbidea idazten du. */
export async function createInvitationLink(opts: {
  schoolId: string;
  role: "DIRECTOR" | "TEACHER";
  email: string | null;
  createdById: string;
  /** Lehenetsia: iraungitzerik gabe (2100). Erabilera bakarrekoa da beti. */
  days?: number;
  /** true: ikastetxe horretako rol bereko aurreko esteka erabili gabeak baliogabetu */
  revokePrevious?: boolean;
}): Promise<string> {
  const token = randomToken();
  if (opts.revokePrevious) {
    await db
      .update(schema.invitations)
      .set({ usedAt: new Date() })
      .where(and(eq(schema.invitations.schoolId, opts.schoolId), eq(schema.invitations.role, opts.role), isNull(schema.invitations.usedAt)));
  }
  await db.insert(schema.invitations).values({
    schoolId: opts.schoolId,
    email: opts.email,
    role: opts.role,
    tokenHash: sha256(token),
    expiresAt: opts.days ? new Date(Date.now() + opts.days * 24 * 3600_000) : NO_EXPIRY,
    createdById: opts.createdById,
  });
  return `${appBaseUrl()}/gonbidapena/${token}`;
}

/** APP_URL aldagaia; bestela, eskaeraren ostalaria. */
export function appBaseUrl(): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return host ? `${proto}://${host}` : "";
}
