import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata = { title: "Laguntza — Irakurketa Autodiagnostikoa" };

const videos = [
  { file: "1-zuzendaritza", title: "Zuzendaritza", text: "Alta eman, irakasleak gonbidatu, taldeak eta ikasleak sortu, irakasleak esleitu eta ikasturte berrira pasatu." },
  { file: "2-irakaslea", title: "Irakaslea", text: "Kontua sortu, proba-saioak ireki, galdera irekiak zuzendu, emaitzak ikusi, esku-hartzeak erregistratu eta txostenak atera." },
  { file: "3-ikaslea", title: "Ikaslea", text: "Kodearekin eta PINarekin sartu, proba egin eta bidali, eta emaitzak ikusi." },
];

export default function Page() {
  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <Logo />
      <div>
        <h1 className="h1">Laguntza: nola erabili</h1>
        <p className="muted mt-1">Bideo laburrak rol bakoitzeko, eta pantaila-argazkiekin urratsez urratseko gida.</p>
      </div>

      <a href="/gida/gida.pdf" className="btn inline-block" target="_blank" rel="noopener">📄 Gida osoa (PDF, urratsez urrats)</a>

      <section className="card space-y-2">
        <h2 className="h2">Lehen aldiz: ordena gomendatua</h2>
        <ol className="list-decimal space-y-1 pl-6 text-sm">
          <li>Zuzendaritzak alta-esteka ireki eta kontua sortzen du.</li>
          <li>Zuzendaritzak irakasleak gonbidatzen ditu (<b>Ikastetxea</b> atalean, esteka bat bakoitzari).</li>
          <li>Irakasleek esteka ireki eta kontua sortzen dute.</li>
          <li>Zuzendaritzak taldeak sortu, irakasleak esleitu eta ikasleak sortzen ditu (txartelak inprimatu).</li>
          <li>Irakasleak proba-saioa irekitzen du; ikasleek proba egiten dute.</li>
          <li>Irakasleak galdera irekiak zuzendu eta emaitzak aztertzen ditu.</li>
        </ol>
      </section>

      {videos.map((v) => (
        <section key={v.file} className="card space-y-3">
          <h2 className="h2">{v.title}</h2>
          <p className="text-sm">{v.text}</p>
          <video controls preload="none" poster={`/gida/${v.file}.jpg`} className="w-full rounded-lg border border-stone-200">
            <source src={`/gida/${v.file}.mp4`} type="video/mp4" />
          </video>
        </section>
      ))}

      <p className="text-center text-xs text-stone-400">
        <Link href="/login" className="hover:underline">← Saioa hasi</Link>
      </p>
    </main>
  );
}
