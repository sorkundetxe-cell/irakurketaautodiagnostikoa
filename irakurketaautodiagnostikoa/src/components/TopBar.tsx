import Link from "next/link";
import { logout } from "@/app/login/actions";
import { Logo } from "./ui";

export function TopBar({ home, who, links }: { home: string; who: string; links: { href: string; label: string }[] }) {
  return (
    <header className="no-print border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href={home}><Logo small /></Link>
        <nav className="flex flex-wrap gap-1 text-sm">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-2.5 py-1.5 font-medium text-stone-700 hover:bg-stone-100">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-stone-500">{who}</span>
          <form action={logout}><button className="btn-secondary px-3 py-1.5">Irten</button></form>
        </div>
      </div>
    </header>
  );
}
