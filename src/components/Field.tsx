/** Shared by every field. Add a height (inputClass) or let the content decide (areaClass). */
const box = "block w-full rounded-2xl border border-or-pale/25 bg-black/20 px-4 text-base text-neige [color-scheme:dark] transition-colors placeholder:text-or-pale/45 read-only:text-or-pale/75 hover:border-or-pale/40 focus:border-or focus:outline-none focus-visible:outline-none aria-[invalid=true]:border-[#ffb3bd]";
export const inputClass = `${box} h-[3.25rem]`;
export const areaClass = `${box} resize-none py-3 leading-relaxed`;

export function Field({ label, name, errors, children, hint }: {
  label: string; name: string; errors?: string[]; children: React.ReactNode; hint?: string;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={name} className="mb-2 block text-sm font-semibold text-or-pale">{label}</label>
      {children}
      {hint && <p className="mt-2 text-sm text-or-pale/75">{hint}</p>}
      {errors?.length ? <p role="alert" className="mt-2 text-sm font-semibold text-[#ffb3bd]">{errors.join(" ")}</p> : null}
    </div>
  );
}

export function Notice({ kind, children }: { kind: "ok" | "error"; children: React.ReactNode }) {
  return kind === "error" ? (
    <p role="alert" className="font-semibold text-[#ffb3bd]">{children}</p>
  ) : (
    <p role="status" className="font-semibold text-or">{children}</p>
  );
}
