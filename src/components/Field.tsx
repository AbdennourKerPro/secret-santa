/** Shared by every field. Add a height (inputClass) or let the content decide (areaClass). */
const box = "block w-full rounded-2xl border border-encre/15 bg-white px-4 text-base text-encre [color-scheme:light] transition-colors placeholder:text-encre-douce/60 read-only:text-encre-douce hover:border-encre/10 focus:border-rouge focus:outline-none focus-visible:outline-none aria-[invalid=true]:border-rouge";
export const inputClass = `${box} h-[3.25rem]`;
export const areaClass = `${box} resize-none py-3 leading-relaxed`;

export function Field({ label, name, errors, children, hint }: {
  label: string; name: string; errors?: string[]; children: React.ReactNode; hint?: string;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={name} className="mb-2 block text-sm font-semibold text-encre">{label}</label>
      {children}
      {hint && <p className="mt-2 text-sm text-encre-douce">{hint}</p>}
      {errors?.length ? <p role="alert" className="mt-2 text-sm font-semibold text-rouge-profond">{errors.join(" ")}</p> : null}
    </div>
  );
}

export function Notice({ kind, children }: { kind: "ok" | "error"; children: React.ReactNode }) {
  return kind === "error" ? (
    <p role="alert" className="font-semibold text-rouge-profond">{children}</p>
  ) : (
    <p role="status" className="font-semibold text-ambre">{children}</p>
  );
}
