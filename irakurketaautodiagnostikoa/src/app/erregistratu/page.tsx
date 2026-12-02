import { Logo } from "@/components/ui";
import Form from "./Form";

export default function Page() {
  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <Logo />
      <div>
        <h1 className="h1">Ikastetxe berriaren alta</h1>
        <p className="muted mt-1">
          Eskaera plataformako administratzaileak egiaztatuko du. Onartu ondoren, irakasleak zuk gonbidatuko dituzu. Irakasleek ez dute hemen
          erregistratu behar.
        </p>
      </div>
      <Form />
    </main>
  );
}
