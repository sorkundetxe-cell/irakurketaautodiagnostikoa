import { logout } from "@/app/login/actions";
import { Logo } from "@/components/ui";
import { requireStudent } from "@/lib/auth";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const st = await requireStudent();
  return (
    <div className={st.largeText ? "large-text" : ""}>
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <a href="/ikaslea"><Logo small /></a>
          <span className="ml-auto font-mono text-sm text-stone-600">{st.code}</span>
          <form action={logout}><button className="btn-secondary px-3 py-1.5">Irten</button></form>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">{children}</main>
    </div>
  );
}
