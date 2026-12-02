import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function Home() {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  if (u.kind === "student") redirect("/ikaslea");
  redirect(u.role === "ADMIN" ? "/admin" : "/irakasle");
}
