import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata = { title: "Pribatutasuna — Irakurketa Autodiagnostikoa" };

export default function Page() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <Logo />
      <h1 className="h1">Pribatutasuna eta datuen babesa</h1>
      <p className="alert-info">
        Testu hau txantiloi bat da. Plataforma erabiltzen hasi aurretik, ikastetxeek eta plataformaren arduradunak beren datuen babeserako
        ordezkariarekin (DPO) berrikusi eta osatu behar dute.
      </p>
      <section className="space-y-2">
        <h2 className="h2">Zer datu gordetzen dira</h2>
        <ul className="list-disc space-y-1 pl-6 text-sm">
          <li><b>Ikasleak:</b> kode pseudonimo bat (ez izen-abizenik), PINaren hash bat eta PINa zifratuta (zuzendaritzak txartelak berriz inprimatzeko), ikastetxeak aukeran jarritako etiketa labur bat (adib. inizialak), ikasturte bakoitzeko maila eta taldea, proben erantzunak eta emaitzak, eta esku-hartzeen erregistroa.</li>
          <li><b>Irakasleak eta zuzendaritza:</b> izena, helbide elektronikoa, pasahitzaren hash bat eta rola.</li>
          <li><b>Erregistro teknikoak:</b> saio-hasierak eta datuen kontsulta/deskargak (auditoria), segurtasunerako.</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="h2">Zertarako</h2>
        <p className="text-sm">Ikasleen irakurketa-ulermena ebaluatzeko, errefortzu-beharrak identifikatzeko eta ikasturtez ikasturteko bilakaera jarraitzeko. Ez da beste helbururik, ez publizitaterik, ez datuen salmentarik.</p>
      </section>
      <section className="space-y-2">
        <h2 className="h2">Nork ikusten ditu</h2>
        <p className="text-sm">Ikastetxe bakoitzak bere datuak bakarrik ikusten ditu. Irakasleek esleituta dituzten taldeak; zuzendaritzak ikastetxe osoa; ikasleek beren emaitzak. Kodearen eta ikaslearen arteko lotura ikastetxean bakarrik gordetzen da, plataformatik kanpo.</p>
      </section>
      <section className="space-y-2">
        <h2 className="h2">Arduraduna eta eskubideak</h2>
        <p className="text-sm">Datuen arduraduna ikastetxea da. Familiek sarbide-, zuzenketa- eta ezabatze-eskubideak ikastetxearen bidez erabil ditzakete.</p>
      </section>
      <section className="space-y-2">
        <h2 className="h2">Gordetzeko epea</h2>
        <p className="text-sm">Ikaslea ikastetxean dagoen bitartean, eta ikastetxetik joan ondoren ikastetxeak erabakitako epean. Epe hori igarotakoan datuak ezabatu edo anonimizatu egiten dira.</p>
      </section>
      <Link href="/login" className="link">← Itzuli</Link>
    </main>
  );
}
