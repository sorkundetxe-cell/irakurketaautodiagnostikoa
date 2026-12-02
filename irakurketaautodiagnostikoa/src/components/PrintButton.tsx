"use client";

export function PrintButton({ label = "Inprimatu / gorde PDF gisa" }: { label?: string }) {
  return <button type="button" className="btn no-print" onClick={() => window.print()}>{label}</button>;
}
