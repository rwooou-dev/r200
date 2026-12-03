"use client";
import { useActionState } from "react";
import { saveClient } from "../../actions";
import { SubmitButton } from "@/components/ConfirmSubmit";

type Client = Partial<Record<
  "id" | "type" | "name" | "contact_person" | "phone" | "email" | "city" | "vat_number" | "cr_number" |
  "building_number" | "street_name" | "district" | "postal_code" | "additional_number" | "notes", string | null>>;

export function ClientForm({ c, l, types, saveLabel, cancelHref, cancelLabel }: {
  c?: Client; l: Record<string, string>; types: Record<string, string>; saveLabel: string; cancelHref: string; cancelLabel: string;
}) {
  const [state, action] = useActionState(saveClient, undefined);
  // React 19 يعيد ضبط النموذج بعد كل إرسال: نعرض القيم المحفوظة في القاعدة بعد النجاح،
  // وما كتبه المستخدم عند الخطأ، ونعيد بناء الحقول حتى لا تظهر قيم قديمة
  const fresh = state?.values;
  const v = (k: keyof Client) => (fresh && k in fresh ? fresh[k] : c?.[k]) ?? "";
  return (
    <form action={action} className="form" key={state?.at ?? 0}>
      {state?.error && <div className="alert alert-err full" role="alert">{state.error}</div>}
      {state?.ok && <div className="alert alert-ok full" role="status">{state.ok}</div>}
      {c?.id && <input type="hidden" name="id" value={c.id} />}
      <div className="field"><label htmlFor="type">{l.type}</label>
        <select id="type" name="type" defaultValue={v("type") || "individual"}>
          {Object.entries(types).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select></div>
      <div className="field"><label htmlFor="name">{l.name} *</label>
        <input id="name" name="name" type="text" required minLength={2} maxLength={160} defaultValue={v("name")} /></div>
      <div className="field"><label htmlFor="phone">{l.phone} *</label>
        <input id="phone" name="phone" type="tel" required dir="ltr" inputMode="tel" placeholder="05XXXXXXXX" maxLength={20} defaultValue={v("phone")} /></div>
      <div className="field"><label htmlFor="email">{l.email}</label>
        <input id="email" name="email" type="email" dir="ltr" maxLength={160} defaultValue={v("email")} /></div>
      <div className="field"><label htmlFor="city">{l.city}</label>
        <input id="city" name="city" type="text" maxLength={60} list="cities" defaultValue={v("city")} /></div>
      <div className="field"><label htmlFor="contact_person">{l.contactPerson}</label>
        <input id="contact_person" name="contact_person" type="text" maxLength={120} defaultValue={v("contact_person")} /></div>

      <div className="section-title">{l.taxSection}</div>
      <div className="field"><label htmlFor="vat_number">{l.vat}</label>
        <input id="vat_number" name="vat_number" type="text" dir="ltr" inputMode="numeric" pattern="[3٣][0-9٠-٩]{13}[3٣]" maxLength={15} placeholder="3XXXXXXXXXXXXX3" defaultValue={v("vat_number")} /></div>
      <div className="field"><label htmlFor="cr_number">{l.cr}</label>
        <input id="cr_number" name="cr_number" type="text" dir="ltr" inputMode="numeric" pattern="[0-9٠-٩]{10}" maxLength={10} defaultValue={v("cr_number")} /></div>
      <div className="field"><label htmlFor="building_number">{l.building}</label>
        <input id="building_number" name="building_number" type="text" dir="ltr" inputMode="numeric" pattern="[0-9٠-٩]{4}" maxLength={4} defaultValue={v("building_number")} /></div>
      <div className="field"><label htmlFor="street_name">{l.street}</label>
        <input id="street_name" name="street_name" type="text" maxLength={120} defaultValue={v("street_name")} /></div>
      <div className="field"><label htmlFor="district">{l.district}</label>
        <input id="district" name="district" type="text" maxLength={120} defaultValue={v("district")} /></div>
      <div className="field"><label htmlFor="postal_code">{l.postal}</label>
        <input id="postal_code" name="postal_code" type="text" dir="ltr" inputMode="numeric" pattern="[0-9٠-٩]{5}" maxLength={5} defaultValue={v("postal_code")} /></div>
      <div className="field"><label htmlFor="additional_number">{l.additional}</label>
        <input id="additional_number" name="additional_number" type="text" dir="ltr" inputMode="numeric" pattern="[0-9٠-٩]{4}" maxLength={4} defaultValue={v("additional_number")} /></div>
      <div className="field full"><label htmlFor="notes">{l.notes}</label>
        <textarea id="notes" name="notes" maxLength={4000} defaultValue={v("notes")} /></div>
      <div className="form-actions full">
        <SubmitButton label={saveLabel} />
        <a href={cancelHref} className="btn btn-line">{cancelLabel}</a>
      </div>
      <datalist id="cities">
        {["الرياض", "المدينة المنورة", "جدة", "مكة المكرمة", "الدمام", "الخبر", "تبوك", "ينبع", "أبها", "القصيم"].map((c) => <option key={c} value={c} />)}
      </datalist>
    </form>
  );
}
