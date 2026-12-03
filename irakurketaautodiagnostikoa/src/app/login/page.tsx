import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import LoginForms from "./LoginForms";

export default async function LoginPage({ searchParams }: { searchParams: { ikaslea?: string } }) {
  const u = await getCurrentUser();
  if (u) redirect("/");
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <div className="text-center">
        <div className="flex justify-center"><Logo /></div>
        <p className="muted mt-2">Irakurketa-prozesua eta ulermen-estrategiak ebaluatzeko tresna</p>
      </div>
      <LoginForms defaultStudent={searchParams.ikaslea === "1"} />
      <p className="text-center text-xs text-stone-400">
        <Link href="/laguntza" className="hover:underline">Laguntza (bideoak eta gida)</Link> · <Link href="/pribatutasuna" className="hover:underline">Pribatutasuna</Link>
      </p>
    </main>
  );
}
