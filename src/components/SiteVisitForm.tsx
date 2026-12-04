"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { submitSiteVisit } from "@/app/request-action";

const T = {
  ar: {
    title: "اطلب معاينة لموقعك", lead: "اترك بياناتك وسيتواصل معك فريقنا لتحديد موعد المعاينة. نخدم عملاءنا في مختلف مناطق المملكة العربية السعودية.",
    name: "الاسم", phone: "رقم الجوال", city: "المدينة", other: "مدينة أخرى…", cityOther: "اكتب اسم المدينة",
    service: "الخدمة المطلوبة", choose: "اختر الخدمة", email: "البريد الإلكتروني", optional: "اختياري",
    date: "التاريخ المفضل للمعاينة", desc: "وصف مختصر للمشروع", descPh: "مثال: هدم فيلا دورين وبناء عظم جديد في حي…",
    consent: "أوافق على تواصل شركة ساحل البحر الأحمر معي بخصوص هذا الطلب. لن تُستخدم بياناتي لأي غرض آخر.",
    send: "إرسال الطلب", sending: "جارٍ الإرسال…",
    doneTitle: "تم استلام طلبك بنجاح", doneBody: "رقم طلبك:", doneNext: "سيتواصل معك فريقنا قريباً لتأكيد موعد المعاينة.",
    wa: "تواصل عبر واتساب", back: "العودة للموقع",
    services: { demolition: "الهدم والإزالة", excavation: "الحفر وتجهيز الموقع", structural: "إنشاءات العظم", finishing: "التشطيبات النهائية", other: "أكثر من خدمة / أخرى" },
    cities: ["الرياض", "المدينة المنورة", "جدة", "مكة المكرمة", "الدمام", "الخبر", "تبوك", "ينبع", "أبها", "القصيم"],
    waText: "السلام عليكم، أرسلت طلب معاينة رقم ",
  },
  en: {
    title: "Book a site survey", lead: "Leave your details and our team will contact you to schedule the survey. We serve clients across all regions of the Kingdom of Saudi Arabia.",
    name: "Name", phone: "Mobile number", city: "City", other: "Other city…", cityOther: "Type the city name",
    service: "Service needed", choose: "Choose a service", email: "Email", optional: "optional",
    date: "Preferred survey date", desc: "Short project description", descPh: "e.g. demolish a two-storey villa and build a new structure in…",
    consent: "I agree to be contacted by Sahel Red Sea about this request. My data will not be used for any other purpose.",
    send: "Send request", sending: "Sending…",
    doneTitle: "Your request has been received", doneBody: "Your request number:", doneNext: "Our team will contact you soon to confirm the survey date.",
    wa: "Chat on WhatsApp", back: "Back to website",
    services: { demolition: "Demolition & removal", excavation: "Excavation & site prep", structural: "Structural works", finishing: "Final finishing", other: "Several services / other" },
    cities: ["Riyadh", "Madinah", "Jeddah", "Makkah", "Dammam", "Khobar", "Tabuk", "Yanbu", "Abha", "Qassim"],
    waText: "Hello, I sent site survey request no. ",
  },
};

function Send({ l }: { l: (typeof T)["ar"] }) {
  const { pending } = useFormStatus();
  return <button className="btn btn-gold sv-send" type="submit" disabled={pending} aria-busy={pending}>{pending ? l.sending : l.send}</button>;
}

export function SiteVisitForm({ lang }: { lang: "ar" | "en" }) {
  const l = T[lang];
  const [state, action] = useActionState(submitSiteVisit, undefined);
  const tsRef = useRef<HTMLInputElement>(null); // بدون JavaScript تبقى القيمة 1 فلا يُرفض الإرسال
  const prev = state?.values;
  const val = (k: string) => prev?.[k] ?? "";
  const [otherCity, setOtherCity] = useState(false);
  const showOther = otherCity || prev?.city === "__other";
  useEffect(() => { if (tsRef.current) tsRef.current.value = String(Date.now()); }, []);
  const home = lang === "en" ? "/en/" : "/";

  if (state?.ok) {
    const wa = `https://wa.me/966540452581?text=${encodeURIComponent(l.waText + state.ok)}`;
    return (
      <div className="sv-done" role="status">
        <div className="sv-check" aria-hidden="true">✓</div>
        <h2>{l.doneTitle}</h2>
        <p>{l.doneBody} <b className="ltr">{state.ok}</b></p>
        <p className="sv-muted">{l.doneNext}</p>
        <div className="sv-actions">
          <a className="btn btn-gold" href={wa} target="_blank" rel="noopener">{l.wa}</a>
          <a className="btn btn-line" href={home}>{l.back}</a>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="sv-form" key={state?.at ?? 0}>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="ts" defaultValue="1" ref={tsRef} />
      <div className="sv-hp" aria-hidden="true"><label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {state?.error && <div className="sv-alert" role="alert">{state.error}</div>}

      <div className="sv-grid">
        <div className="sv-field"><label htmlFor="sv-name">{l.name} *</label>
          <input id="sv-name" name="name" type="text" required minLength={2} maxLength={120} autoComplete="name" defaultValue={val("name")} aria-invalid={state?.field === "name" || undefined} /></div>
        <div className="sv-field"><label htmlFor="sv-phone">{l.phone} *</label>
          <input id="sv-phone" name="phone" type="tel" required inputMode="tel" autoComplete="tel" dir="ltr" placeholder="05XXXXXXXX" maxLength={20} defaultValue={val("phone")} aria-invalid={state?.field === "phone" || undefined} /></div>
        <div className="sv-field"><label htmlFor="sv-city">{l.city} *</label>
          <select id="sv-city" name="city" required defaultValue={val("city")} onChange={(e) => setOtherCity(e.target.value === "__other")}>
            <option value="" disabled>—</option>
            {l.cities.map((c) => <option key={c} value={c}>{c}</option>)}
            <option value="__other">{l.other}</option>
          </select>
          {showOther && <input name="city_other" defaultValue={val("city_other")} type="text" required minLength={2} maxLength={60} placeholder={l.cityOther} aria-label={l.cityOther} style={{ marginTop: 8 }} />}
        </div>
        <div className="sv-field"><label htmlFor="sv-service">{l.service} *</label>
          <select id="sv-service" name="service" required defaultValue={val("service")}>
            <option value="" disabled>{l.choose}</option>
            {Object.entries(l.services).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></div>
        <div className="sv-field"><label htmlFor="sv-date">{l.date} <small>({l.optional})</small></label>
          <input id="sv-date" name="preferred_date" type="date" dir="ltr" defaultValue={val("preferred_date")} /></div>
        <div className="sv-field"><label htmlFor="sv-email">{l.email} <small>({l.optional})</small></label>
          <input id="sv-email" name="email" type="email" dir="ltr" autoComplete="email" maxLength={160} defaultValue={val("email")} aria-invalid={state?.field === "email" || undefined} /></div>
        <div className="sv-field sv-full"><label htmlFor="sv-desc">{l.desc} <small>({l.optional})</small></label>
          <textarea id="sv-desc" name="description" maxLength={2000} placeholder={l.descPh} defaultValue={val("description")} /></div>
        <label className="sv-consent sv-full"><input type="checkbox" name="consent" required defaultChecked={prev?.consent === "on"} /> <span>{l.consent}</span></label>
      </div>
      <Send l={l} />
    </form>
  );
}
