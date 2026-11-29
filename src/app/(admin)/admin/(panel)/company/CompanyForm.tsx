"use client";
import { useActionState } from "react";
import { saveCompany } from "../../actions";
import { SubmitButton } from "@/components/ConfirmSubmit";

type Org = Record<string, string | null | boolean | undefined>;

export function CompanyForm({ org, l, saveLabel }: { org: Org; l: Record<string, string>; saveLabel: string }) {
  const [state, action] = useActionState(saveCompany, undefined);
  const v = (k: string) => (typeof org[k] === "string" ? (org[k] as string) : "");
  const F = ({ name, label, ltr, pattern, max, full }: { name: string; label: string; ltr?: boolean; pattern?: string; max?: number; full?: boolean }) => (
    <div className={`field${full ? " full" : ""}`}><label htmlFor={name}>{label}</label>
      <input id={name} name={name} type="text" dir={ltr ? "ltr" : undefined} pattern={pattern} maxLength={max} defaultValue={v(name)} inputMode={pattern?.startsWith("[0-9]") || pattern?.startsWith("3") ? "numeric" : undefined} /></div>
  );
  return (
    <form action={action} className="form">
      {state?.error && <div className="alert alert-err full" role="alert">{state.error}</div>}
      {state?.ok && <div className="alert alert-ok full" role="status">{state.ok}</div>}
      <F name="legal_name_ar" label={l.legalAr} max={200} />
      <F name="legal_name_en" label={l.legalEn} ltr max={200} />
      <F name="cr_number" label={l.cr} ltr pattern="[0-9]{10}" max={10} />
      <F name="vat_number" label={l.vat} ltr pattern="3[0-9]{13}3" max={15} />
      <F name="phone" label={l.phone} ltr max={20} />
      <F name="email" label={l.email} ltr max={160} />
      <F name="website" label={l.website} ltr max={200} full />
      <div className="section-title">{l.c_address}</div>
      <F name="building_number" label={l.c_building} ltr pattern="[0-9]{4}" max={4} />
      <F name="street_name" label={l.c_street} max={120} />
      <F name="district" label={l.c_district} max={120} />
      <F name="city" label={l.c_city} max={60} />
      <F name="postal_code" label={l.c_postal} ltr pattern="[0-9]{5}" max={5} />
      <F name="additional_number" label={l.c_additional} ltr pattern="[0-9]{4}" max={4} />
      <div className="section-title">{l.bank}</div>
      <F name="bank_name" label={l.bank} max={120} />
      <F name="iban" label={l.iban} ltr max={34} />
      <div className="form-actions full"><SubmitButton label={saveLabel} /></div>
    </form>
  );
}
