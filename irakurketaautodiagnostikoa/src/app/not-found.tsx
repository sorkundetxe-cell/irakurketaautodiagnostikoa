import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md p-10 text-center">
      <h1 className="h1">Ez da aurkitu</h1>
      <p className="muted mt-2">Orri hau ez dago edo ez duzu ikusteko baimenik.</p>
      <Link href="/" className="btn mt-6">Hasierara itzuli</Link>
    </main>
  );
}
