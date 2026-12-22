import Link from "next/link";
import { LANGUAGE_LABEL, SKILL_LABEL } from "@/lib/labels";
import { kindKey, type TestKind } from "@/lib/results";

/** Proba-motaren hautatzailea (Irakurmena · Euskara, Entzumena · Gaztelania…). Mota bat baino gehiago dagoenean bakarrik. */
export function KindPicker({ kinds, selected, base }: { kinds: TestKind[]; selected?: TestKind; base: string }) {
  if (kinds.length < 2) return null;
  return (
    <div className="no-print flex flex-wrap gap-2">
      {kinds.map((k) => {
        const on = selected && kindKey(k) === kindKey(selected);
        return (
          <Link key={kindKey(k)} href={`${base}?mota=${kindKey(k)}`} className={`rounded-full px-3 py-1 text-sm ${on ? "bg-brand-500 text-white" : "bg-stone-100"}`}>
            {SKILL_LABEL[k.skill]} · {LANGUAGE_LABEL[k.language] ?? k.language}
          </Link>
        );
      })}
    </div>
  );
}
