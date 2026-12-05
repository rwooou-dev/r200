"use client";
import { useActionState } from "react";
import { saveContract } from "../../actions";
import { SubmitButton } from "@/components/ConfirmSubmit";

type C = Record<string, string | number | null>;

export function ContractForm({ c, l, saveLabel, locked }: { c: C; l: Record<string, string>; saveLabel: string; locked: boolean }) {
  const [state, action] = useActionState(saveContract, undefined);
  // React يفرّغ النموذج بعد كل إرسال: نعيد ما كُتب (عند الخطأ) أو ما حُفظ فعلاً (عند النجاح)
  const v = (k: string) => state?.values?.[k] ?? (c[k] == null ? "" : String(c[k]));
  return (
    <form action={action} className="form" key={state?.at ?? 0}>
      {state?.error && <div className="alert alert-err full" role="alert">{state.error}</div>}
      {state?.ok && <div className="alert alert-ok full" role="status">{state.ok}</div>}
      <input type="hidden" name="id" value={String(c.id)} />
      <fieldset disabled={locked} style={{ display: "contents" }}>
        <div className="field full"><label htmlFor="title">{l.contractTitle}</label>
          <input id="title" name="title" type="text" required minLength={2} maxLength={200} defaultValue={v("title")} /></div>
        <div className="field full"><label htmlFor="scope">{l.scope}</label>
          <textarea id="scope" name="scope" maxLength={8000} rows={4} defaultValue={v("scope")} /></div>
        <div className="field"><label htmlFor="site_location">{l.location}</label>
          <input id="site_location" name="site_location" type="text" maxLength={300} defaultValue={v("site_location")} /></div>
        <div className="field"><label htmlFor="city">{l.city}</label>
          <input id="city" name="city" type="text" maxLength={60} defaultValue={v("city")} /></div>
        <div className="field"><label htmlFor="start_date">{l.startDate}</label>
          <input id="start_date" name="start_date" type="date" dir="ltr" defaultValue={v("start_date")} /></div>
        <div className="field"><label htmlFor="duration_days">{l.duration}</label>
          <input id="duration_days" name="duration_days" type="text" inputMode="numeric" dir="ltr" pattern="[0-9٠-٩]{1,4}" maxLength={4} defaultValue={v("duration_days")} /></div>
        <div className="field"><label htmlFor="contract_value">{l.value}</label>
          <input id="contract_value" name="contract_value" type="text" inputMode="decimal" dir="ltr" pattern="[0-9٠-٩,٬.\s]{1,18}" maxLength={18} defaultValue={v("contract_value")} />
          <small className="muted">{l.valueHint}</small></div>
        <div className="field"><label htmlFor="payment_terms">{l.payment}</label>
          <textarea id="payment_terms" name="payment_terms" maxLength={4000} rows={3} defaultValue={v("payment_terms")} /></div>
        <div className="field full"><label htmlFor="terms">{l.terms}</label>
          <textarea id="terms" name="terms" required minLength={10} maxLength={20000} rows={16} defaultValue={v("terms")} style={{ lineHeight: 1.9 }} />
          <small className="muted">{l.termsHint}</small></div>
      </fieldset>
      {!locked && <div className="form-actions full"><SubmitButton label={saveLabel} /></div>}
    </form>
  );
}
