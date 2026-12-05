"use client";
import { useActionState } from "react";
import { saveCompany } from "../../actions";
import { SubmitButton } from "@/components/ConfirmSubmit";

type Org = Record<string, string | null | boolean | undefined>;

function F({ name, label, v, ltr, pattern, max, full }: { name: string; label: string; v: string; ltr?: boolean; pattern?: string; max?: number; full?: boolean }) {
  return (
    <div className={`field${full ? " full" : ""}`}><label htmlFor={name}>{label}</label>
      <input id={name} name={name} type="text" dir={ltr ? "ltr" : undefined} pattern={pattern} maxLength={max} defaultValue={v}
             inputMode={pattern?.startsWith("[0-9") || pattern?.startsWith("[3") ? "numeric" : undefined} /></div>
  );
}

export function CompanyForm({ org, l, saveLabel }: { org: Org; l: Record<string, string>; saveLabel: string }) {
  const [state, action] = useActionState(saveCompany, undefined);
  const v = (k: string) => (typeof org[k] === "string" ? (org[k] as string) : "");
  return (
    <form action={action} className="form">
      {state?.error && <div className="alert alert-err full" role="alert">{state.error}</div>}
      {state?.ok && <div className="alert alert-ok full" role="status">{state.ok}</div>}
      <F v={v("legal_name_ar")} name="legal_name_ar" label={l.legalAr} max={200} />
      <F v={v("legal_name_en")} name="legal_name_en" label={l.legalEn} ltr max={200} />
      <F v={v("cr_number")} name="cr_number" label={l.cr} ltr pattern="[0-9٠-٩]{10}" max={10} />
      <F v={v("vat_number")} name="vat_number" label={l.vat} ltr pattern="[3٣][0-9٠-٩]{13}[3٣]" max={15} />
      <F v={v("phone")} name="phone" label={l.phone} ltr max={20} />
      <F v={v("email")} name="email" label={l.email} ltr max={160} />
      <F v={v("website")} name="website" label={l.website} ltr max={200} full />
      <div className="section-title">{l.c_address}</div>
      <F v={v("building_number")} name="building_number" label={l.c_building} ltr pattern="[0-9٠-٩]{4}" max={4} />
      <F v={v("street_name")} name="street_name" label={l.c_street} max={120} />
      <F v={v("district")} name="district" label={l.c_district} max={120} />
      <F v={v("city")} name="city" label={l.c_city} max={60} />
      <F v={v("postal_code")} name="postal_code" label={l.c_postal} ltr pattern="[0-9٠-٩]{5}" max={5} />
      <F v={v("additional_number")} name="additional_number" label={l.c_additional} ltr pattern="[0-9٠-٩]{4}" max={4} />
      <div className="section-title">{l.bank}</div>
      <F v={v("bank_name")} name="bank_name" label={l.bank} max={120} />
      <F v={v("iban")} name="iban" label={l.iban} ltr max={34} />
      <div className="section-title">{l.ct_title}</div>
      <div className="field full">
        <textarea id="contract_terms" name="contract_terms" aria-label={l.ct_title} rows={10} maxLength={20000} defaultValue={v("contract_terms")} style={{ lineHeight: 1.9 }} />
        <small className="muted">{l.ct_help}</small>
      </div>
      <div className="form-actions full"><SubmitButton label={saveLabel} /></div>
    </form>
  );
}
