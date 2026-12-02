"use client";

import { useEffect, useRef } from "react";
import { useFormState, useFormStatus } from "react-dom";

type State = { error?: string; ok?: string; data?: unknown } | undefined;

function Submit({ label, className }: { label: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className ?? "btn"} disabled={pending}>
      {pending ? "Gordetzen…" : label}
    </button>
  );
}

/** Server action bati lotutako formularioa, errore- eta ok-mezuekin. */
export function ActionForm({
  action,
  children,
  submitLabel,
  className,
  buttonClassName,
  resetOnOk = true,
}: {
  action: (state: State, form: FormData) => Promise<State>;
  children: React.ReactNode;
  submitLabel: string;
  className?: string;
  buttonClassName?: string;
  resetOnOk?: boolean;
}) {
  const [state, formAction] = useFormState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnOk) ref.current?.reset();
  }, [state, resetOnOk]);
  return (
    <form ref={ref} action={formAction} className={className ?? "space-y-3"}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Submit label={submitLabel} className={buttonClassName} />
        {state?.error && <span className="alert-error" role="alert">{state.error}</span>}
        {state?.ok && <span className="alert-ok" role="status">{state.ok}</span>}
      </div>
    </form>
  );
}
