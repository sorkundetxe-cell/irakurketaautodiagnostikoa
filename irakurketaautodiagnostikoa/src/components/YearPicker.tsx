"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function YearPicker({ years, selected }: { years: { startYear: number; label: string; isCurrent: boolean }[]; selected: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-sm no-print">
      <span className="font-medium text-stone-600">Ikasturtea</span>
      <select
        className="input w-auto py-1.5"
        value={selected}
        onChange={(e) => {
          const p = new URLSearchParams(sp.toString());
          p.set("ikasturtea", e.target.value);
          p.delete("taldea");
          router.push(`${pathname}?${p.toString()}`);
        }}
      >
        {years.map((y) => (
          <option key={y.startYear} value={y.startYear}>
            {y.label}{y.isCurrent ? " (unekoa)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
