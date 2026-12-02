import { redirect } from "next/navigation";
import { Logo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "../login/actions";

export default async function Zain() {
  const u = await getCurrentUser();
  if (!u || u.kind !== "staff") redirect("/login");
  if (u.role === "ADMIN" || u.school?.status === "ACTIVE") redirect("/");
  return (
    <main className="mx-auto max-w-lg space-y-4 p-10 text-center">
      <div className="flex justify-center"><Logo /></div>
      <h1 className="h1">{u.school?.status === "SUSPENDED" ? "Ikastetxea etenda dago" : "Alta-eskaera onartzeko zain"}</h1>
      <p className="muted">
        {u.school?.name} ({u.school?.code}). Plataformako administratzaileak ikastetxea egiaztatu eta onartu ondoren sartu ahal izango zara.
      </p>
      <form action={logout}><button className="btn-secondary">Saioa itxi</button></form>
    </main>
  );
}
