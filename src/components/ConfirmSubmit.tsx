"use client";
import { useFormStatus } from "react-dom";

/** زر إرسال يطلب تأكيداً قبل الحذف ويمنع الضغط المزدوج. */
export function ConfirmSubmit({ label, confirm, className = "btn btn-danger btn-sm" }: { label: string; confirm: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      onClick={(e) => { if (!window.confirm(confirm)) e.preventDefault(); }}
    >
      {label}
    </button>
  );
}

export function SubmitButton({ label, className = "btn btn-gold" }: { label: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending ? "…" : label}
    </button>
  );
}
