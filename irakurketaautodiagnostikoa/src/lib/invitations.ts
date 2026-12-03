import "server-only";
import { headers } from "next/headers";
import { db, schema } from "@/db";
import { randomToken, sha256 } from "./codes";

/** Gonbidapen-esteka bat sortzen du. email null bada, gonbidatuak bere helbidea idazten du. */
export async function createInvitationLink(opts: {
  schoolId: string;
  role: "DIRECTOR" | "TEACHER";
  email: string | null;
  createdById: string;
  days: number;
}): Promise<string> {
  const token = randomToken();
  await db.insert(schema.invitations).values({
    schoolId: opts.schoolId,
    email: opts.email,
    role: opts.role,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + opts.days * 24 * 3600_000),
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
