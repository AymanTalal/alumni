import { cloneElement, isValidElement, useId, type ComponentProps } from "react";
import { ChevronDownIcon } from "./icons";

// Shared UI: form pieces (DESIGN.md §5). Markup and styling only.
//   Field       → a <label> with its text, the control inside it, an optional hint, and the
//                 field's OWN error directly under it ("The title can't be empty.")
//   Input, Textarea, Select → the controls, all with the same look and focus ring; a control
//                 marked aria-invalid gets a red border and ring
//   FormMessage → the message a whole form shows after submitting: an error summary (red) or a
//                 success message (green). Today's forms show their errors here; per-field errors
//                 come with the validation middleware and use Field's `error`.

// The look every control shares. The padding is set per control (Input / Textarea: px-3 py-2; Select:
// its own, with room for the chevron), so a compact size can't be overruled by a shared padding.
export const controlClasses =
  "w-full rounded-control border border-border-strong bg-surface text-ink " +
  "placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/25";

type FieldProps = {
  label: string;
  required?: boolean;
  hint?: React.ReactNode;
  error?: string;
  children: React.ReactNode;
};

// The label wraps the control, so clicking the label focuses it and screen readers announce it.
// With an error, the control is marked aria-invalid and points to its message (aria-describedby),
// so a screen reader reads the error together with the field.
export function Field({ label, required, hint, error, children }: FieldProps) {
  const errorId = useId();
  const control =
    error && isValidElement<{ "aria-invalid"?: boolean; "aria-describedby"?: string }>(children)
      ? cloneElement(children, { "aria-invalid": true, "aria-describedby": errorId })
      : children;

  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">
        {label}
        {required && <span className="text-danger"> *</span>}
      </span>
      {control}
      {hint && <span className="text-xs text-muted">{hint}</span>}
      {error && (
        <span id={errorId} className="text-sm text-danger">
          {error}
        </span>
      )}
    </label>
  );
}

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`${controlClasses} px-3 py-2 ${className}`} {...props} />;
}

export function Textarea({ className = "", ...props }: ComponentProps<"textarea">) {
  return <textarea className={`${controlClasses} px-3 py-2 ${className}`} {...props} />;
}

// A select box with ONE look everywhere: the browser's own arrow is replaced by our chevron (an icon
// in the text color, so no extra color), with room on the right so the text never runs under it.
// `compact`: the small size of table rows and row forms — the same height as a small button (h-8),
// so a select, its Update / Save button and a Remove / Delete button line up.
export function Select({ className = "", compact = false, ...props }: ComponentProps<"select"> & { compact?: boolean }) {
  return (
    <span className="relative inline-flex min-w-0">
      <select
        className={`${controlClasses} appearance-none pr-9 ${compact ? "h-8 pl-2.5 text-sm" : "py-2 pl-3"} ${className}`}
        {...props}
      />
      <ChevronDownIcon
        size={16}
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
      />
    </span>
  );
}

// role="alert" makes screen readers read an error out as soon as it appears
export function FormMessage({ tone, children }: { tone: "error" | "success"; children: React.ReactNode }) {
  return tone === "error" ? (
    <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
      {children}
    </p>
  ) : (
    <p role="status" className="rounded-control bg-primary-soft px-3 py-2 text-sm text-primary-hover">
      {children}
    </p>
  );
}
