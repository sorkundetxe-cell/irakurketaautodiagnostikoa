"use client";

import { useFormState, useFormStatus } from "react-dom";
import { createDemo } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return <button className="btn" disabled={pending}>{pending ? "Sortzen… (minutu bat)" : "Sortu demo-ikastetxea"}</button>;
}

export function DemoSchool() {
  const [state, action] = useFormState(createDemo, undefined);
  const d = state?.data;
  return (
    <div className="space-y-3">
      <form action={action}><Submit /></form>
      {state?.error && <p className="alert-error">{state.error}</p>}
      {d && (
        <div className="space-y-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-semibold text-amber-900">⚠️ Pasahitzak eta PINak orain bakarrik ikusten dira. Gorde (inprimatu edo kopiatu) orri hau ixten duzun baino lehen.</p>
          <button type="button" className="btn-secondary no-print" onClick={() => window.print()}>Inprimatu</button>
          <p><b>{d.schoolName}</b> · kodea <span className="font-mono">{d.schoolCode}</span></p>
          <table className="table bg-white">
            <thead><tr><th>Rola</th><th>Sartzeko</th><th>Pasahitza / PINa</th></tr></thead>
            <tbody>
              <tr><td>Zuzendaritza</td><td className="font-mono">{d.director.email}</td><td className="font-mono">{d.director.password}</td></tr>
              <tr><td>Irakaslea</td><td className="font-mono">{d.teacher.email}</td><td className="font-mono">{d.teacher.password}</td></tr>
              {d.students.map((s) => (
                <tr key={s.code}><td>Ikaslea · {s.group}<div className="muted">{s.note}</div></td><td className="font-mono">{s.code}</td><td className="font-mono">{s.pin}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="muted">Zuzendaritza eta irakaslea: “Irakasleak eta zuzendaritza” fitxa. Ikasleak: “Ikasleak” fitxa (kodea + PINa).</p>
        </div>
      )}
    </div>
  );
}
