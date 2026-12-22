"use client";
import { PassageBody } from "@/components/PassageBody";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveAnswer, submitAttempt } from "../../actions";

type Q = { id: string; passageId: string | null; type: "SINGLE_CHOICE" | "OPEN"; prompt: string; options: { id: string; text: string }[] | null };
type P = { id: string; title: string; body: string };
type SaveState = "idle" | "saving" | "saved" | "error";

export default function TestRunner({
  sessionId,
  title,
  passages,
  mode = "online",
  questions,
  initial,
  largeText,
  language,
}: {
  sessionId: string;
  title: string;
  passages: P[];
  mode?: "online" | "paper" | "listening" | "paper-listening";
  questions: Q[];
  initial: Record<string, string>;
  largeText: boolean;
  language: string;
}) {
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [status, setStatus] = useState<Record<string, SaveState>>({});
  const [big, setBig] = useState(largeText);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const persist = useCallback(
    async (q: Q, value: string) => {
      setStatus((s) => ({ ...s, [q.id]: "saving" }));
      try {
        const r = await saveAnswer(
          q.type === "SINGLE_CHOICE" ? { sessionId, questionId: q.id, selectedOptionId: value } : { sessionId, questionId: q.id, text: value },
        );
        setStatus((s) => ({ ...s, [q.id]: r.ok ? "saved" : "error" }));
        if (!r.ok && r.error) setMessage(r.error);
      } catch {
        setStatus((s) => ({ ...s, [q.id]: "error" }));
        setMessage("Ezin izan da gorde. Egiaztatu Interneteko konexioa; berriro saiatuko gara.");
        timers.current[q.id] = setTimeout(() => persist(q, value), 5000);
      }
    },
    [sessionId],
  );

  const onChange = (q: Q, value: string, immediate = false) => {
    setValues((v) => ({ ...v, [q.id]: value }));
    clearTimeout(timers.current[q.id]);
    if (immediate) persist(q, value);
    else timers.current[q.id] = setTimeout(() => persist(q, value), 1200);
  };

  // Orria uztean ohartarazi gorde gabeko aldaketak badaude
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (Object.values(status).includes("saving")) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [status]);

  const paper = mode === "paper" || mode === "paper-listening";
  const answered = questions.filter((q) => (values[q.id] ?? "").trim() !== "").length;
  const byPassage = passages.map((p) => ({ p, qs: questions.filter((q) => q.passageId === p.id) }));
  const orphan = questions.filter((q) => !q.passageId || !passages.some((p) => p.id === q.passageId));
  let n = 0;

  const renderQ = (q: Q) => {
    n++;
    const st = status[q.id];
    return (
      <div key={q.id} className="card space-y-3">
        <p className="font-semibold" lang={language}><span className="mr-2 text-brand-600">{n}.</span>{q.prompt}</p>
        {q.type === "SINGLE_CHOICE" ? (
          <div className="space-y-2" role="radiogroup">
            {q.options!.map((o) => (
              <label key={o.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-stone-200 p-3 hover:bg-stone-50 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                <input type="radio" name={q.id} value={o.id} checked={values[q.id] === o.id} onChange={() => onChange(q, o.id, true)} className="mt-1" />
                <span>{o.text}</span>
              </label>
            ))}
          </div>
        ) : (
          <>
            <textarea
              className="input reading-text min-h-[7rem]"
              value={values[q.id] ?? ""}
              onChange={(e) => onChange(q, e.target.value)}
              onBlur={(e) => onChange(q, e.target.value, true)}
              placeholder={
                paper
                  ? "Kopiatu paperean idatzi duzun erantzuna, zehatz-mehatz."
                  : "Idatzi zure erantzuna zure hitzekin. Esan testuko zein zatitan oinarritzen zaren."
              }
              maxLength={5000}
            />
          </>
        )}
        <p className="h-4 text-xs text-stone-500" aria-live="polite">
          {st === "saving" ? "Gordetzen…" : st === "saved" ? "✓ Gordeta" : st === "error" ? "⚠ Ez da gorde" : ""}
        </p>
      </div>
    );
  };

  return (
    <div className={`space-y-6 ${big ? "large-text" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="h1">{title}</h1>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={big} onChange={(e) => setBig(e.target.checked)} /> Letra handia
        </label>
      </div>
      {paper ? (
        <p className="alert-info">
          <b>Paperean egindako proba pasatzen ari zara.</b> Markatu eta kopiatu paperean jarri dituzun erantzun berberak, aldatu gabe. Erantzunak automatikoki gordetzen dira.
        </p>
      ) : mode === "listening" ? (
        <p className="alert-info">
          <b>Entzumen-proba.</b> Irakasleak entzungaia jarriko du. Entzun arretaz eta erantzun galderei. Erantzunak automatikoki gordetzen dira.
        </p>
      ) : (
        <p className="alert-info">Zure erantzunak automatikoki gordetzen dira. Konexioa galtzen bada, sartu berriro eta jarraitu utzitako lekutik.</p>
      )}
      {message && <p className="alert-error" role="alert">{message}</p>}

      {byPassage.map(({ p, qs }) => (
        <section key={p.id} className="space-y-4">
          {p.body ? (
            <article className="card">
              <h2 className="h2 mb-3">{p.title}</h2>
              <PassageBody body={p.body} lang={language} />
            </article>
          ) : (
            byPassage.length > 1 && <h2 className="h2 border-b border-stone-200 pb-1">{p.title}</h2>
          )}
          {qs.map(renderQ)}
        </section>
      ))}
      {orphan.map(renderQ)}

      <div className="card space-y-3">
        <p>{answered}/{questions.length} galdera erantzunda.</p>
        {!confirming ? (
          <button className="btn" onClick={() => setConfirming(true)}>Amaitu eta bidali</button>
        ) : (
          <form action={submitAttempt} className="space-y-3">
            <input type="hidden" name="sessionId" value={sessionId} />
            <p className="font-semibold">
              Ziur zaude? Bidali ondoren ezin izango duzu aldatu.
              {answered < questions.length && ` ${questions.length - answered} galdera erantzun gabe daude.`}
            </p>
            <div className="flex gap-3">
              <button className="btn">Bai, bidali</button>
              <button type="button" className="btn-secondary" onClick={() => setConfirming(false)}>Ez, berrikusi</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
