import { TopBar } from "@/components/TopBar";
import { requireStaff } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff(["ADMIN"]);
  return (
    <>
      <TopBar home="/admin" who={`${u.name} · Administratzailea`} links={[{ href: "/admin", label: "Ikastetxeak" }, { href: "/admin/probak", label: "Probak" }, { href: "/admin/galderak", label: "Galderen analisia" }]} />
      <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">{children}</main>
    </>
  );
}
