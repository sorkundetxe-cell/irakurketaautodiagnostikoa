import Link from "next/link";
import { Logo } from "@/components/ui";

export default function Page() {
  return (
    <main className="mx-auto max-w-md space-y-6 p-10 text-center">
      <div className="flex justify-center"><Logo /></div>
      <h1 className="h1">Eskerrik asko! 🎉</h1>
      <p>Zure erantzunak gorde dira. Saioa itxi da, beste ikaskide batek gailu hau erabil dezan.</p>
      <Link href="/login?ikaslea=1" className="btn">Itzuli hasierara</Link>
    </main>
  );
}
