"use client";

/** Proposamenak markatu oraindik puntuaziorik ez duten erantzunetan (gorde aurretik irakasleak berrikus ditzake). */
export function AcceptSuggestions() {
  return (
    <button
      type="button"
      className="btn-secondary px-3 py-1 text-xs"
      onClick={() => {
        const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type=radio][data-suggested="1"]'));
        for (const el of inputs) {
          const group = document.querySelectorAll<HTMLInputElement>(`input[type=radio][name="${el.name}"]`);
          if (!Array.from(group).some((g) => g.checked)) el.checked = true;
        }
      }}
    >
      Markatu proposamenak (zuzendu gabeetan)
    </button>
  );
}
