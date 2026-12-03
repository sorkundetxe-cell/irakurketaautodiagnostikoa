"use client";

import { useFormState, useFormStatus } from "react-dom";
import type { SchoolLink } from "./actions";
import { bulkCreateSchools, newDirectorLink } from "./actions";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <button className="btn" disabled={pending}>{pending ? "Sortzen…" : label}</button>;
}

function downloadCsv(rows: SchoolLink[]) {
  const esc = (v: string | null) => `"${(v ?? "").replace(/"/g, '""')}"`;
  const lines = ["Kodea;Ikastetxea;Herria;Titularitatea;Mota;Alta-esteka (zuzendaritza)"].concat(
    rows.map((r) => [r.code, r.name, r.municipality, r.ownership, r.type, r.link].map(esc).join(";")),
  );
  const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `alta-estekak-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}

export function BulkSchoolsForm() {
  const [state, action] = useFormState(bulkCreateSchools, undefined);
  return (
    <div className="space-y-3">
      <form action={action} className="space-y-3">
        <textarea
          name="list"
          rows={8}
          className="input font-mono text-xs"
          placeholder={"Kodea\tIkastetxea\tHerria\tLurraldea\tTitularitatea\n10514\tIES Salburua BHI\tGasteiz\tARABA\tPublikoa\n012540\tCPEIPS San José HLBHIP\tDonostia\tGIPUZKOA\tItunpekoa"}
          required
        />
        <Submit label="Sortu ikastetxeak eta alta-estekak" />
      </form>
      {state?.error && <p className="alert-error">{state.error}</p>}
      {state?.ok && <p className="alert-ok">{state.ok}</p>}
      {state?.data && state.data.length > 0 && (
        <div className="space-y-2">
          <button type="button" className="btn-secondary" onClick={() => downloadCsv(state.data!)}>Deskargatu estekak (CSV / Excel)</button>
          <div className="max-h-96 overflow-auto">
            <table className="table text-xs">
              <thead><tr><th>Kodea</th><th>Ikastetxea</th><th>Esteka</th></tr></thead>
              <tbody>
                {state.data.map((r) => (
                  <tr key={r.code}><td className="font-mono">{r.code}</td><td>{r.name}</td><td className="break-all font-mono">{r.link}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function DirectorLinkButton({ schoolId }: { schoolId: string }) {
  const [state, action] = useFormState(newDirectorLink, undefined);
  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="schoolId" value={schoolId} />
      <button className="btn-secondary px-3 py-1.5 text-xs">Alta-esteka</button>
      {state?.data && <code className="block max-w-xs break-all text-[10px]">{state.data}</code>}
      {state?.error && <span className="text-xs text-rose-700">{state.error}</span>}
    </form>
  );
}
