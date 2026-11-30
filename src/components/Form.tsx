'use client';
import { useFormState, useFormStatus } from 'react-dom';

export type FormState = { error?: string; ok?: string; fields?: Record<string, string> } | undefined;

export function Submit({ children, className = 'btn-primary', pendingText = 'Please wait…' }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending} aria-busy={pending}>{pending ? pendingText : children}</button>;
}

/** Wraps a server action; renders its error / success message and per-field errors via <FieldError />. */
export function ActionForm({ action, children, className }: { action: (s: FormState, f: FormData) => Promise<FormState>; children: React.ReactNode | ((s: FormState) => React.ReactNode); className?: string }) {
  const [state, run] = useFormState(action, undefined as FormState);
  return (
    <form action={run} className={className} noValidate>
      {typeof children === 'function' ? children(state) : children}
      {state?.error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{state.ok}</p>}
    </form>
  );
}
export const FieldError = ({ s, name }: { s: FormState; name: string }) => s?.fields?.[name] ? <p className="mt-1 text-xs text-red-600">{s.fields[name]}</p> : null;
