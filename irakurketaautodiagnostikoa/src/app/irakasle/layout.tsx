import { TopBar } from "@/components/TopBar";
import { requireSchoolStaff } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/labels";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await requireSchoolStaff();
  const links = [
    { href: "/irakasle", label: "Hasiera" },
    { href: "/irakasle/taldeak", label: "Taldeak" },
    { href: "/irakasle/saioak", label: "Proba-saioak" },
    { href: "/irakasle/zuzentzeko", label: "Zuzentzeko" },
    { href: "/irakasle/esku-hartzeak", label: "Esku-hartzeak" },
    { href: "/irakasle/txostenak", label: "Txostenak" },
  ];
  if (u.role === "DIRECTOR") links.push({ href: "/irakasle/galderak", label: "Galderak" }, { href: "/irakasle/ikastetxea", label: "Ikastetxea" });
  links.push({ href: "/laguntza", label: "Laguntza" });
  return (
    <>
      <TopBar home="/irakasle" who={`${u.name} · ${ROLE_LABEL[u.role]} · ${u.school.name}`} links={links} />
      <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">{children}</main>
    </>
  );
}
