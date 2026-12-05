"use server";
import { headers } from "next/headers";
import { createAnonClient } from "@/lib/supabase/server";
import { isConfigured } from "@/lib/supabase/env";
import { emailConfigured, sendEmail } from "@/lib/notify";

export type SubmitState = { ok?: string; error?: string; field?: string; values?: Record<string, string>; at?: number } | undefined;

const MSG = {
  ar: {
    invalid_name: "يرجى كتابة الاسم.", invalid_phone: "رقم الجوال غير صحيح. مثال: 05XXXXXXXX", invalid_city: "يرجى اختيار المدينة.",
    invalid_service: "يرجى اختيار الخدمة.", invalid_email: "البريد الإلكتروني غير صحيح.", invalid_date: "التاريخ غير صالح.",
    invalid_description: "الوصف طويل جداً.", rate_limited: "تم استلام عدة طلبات من هذا الرقم مؤخراً. سنتواصل معك قريباً، أو راسلنا على واتساب.",
    consent: "يرجى الموافقة على التواصل معك بخصوص طلبك.", generic: "تعذّر إرسال الطلب الآن. حاول مرة أخرى أو تواصل معنا عبر واتساب.",
    notConfigured: "النموذج غير متاح حالياً. تواصل معنا عبر واتساب أو الاتصال.",
  },
  en: {
    invalid_name: "Please enter your name.", invalid_phone: "Invalid mobile number. Example: 05XXXXXXXX", invalid_city: "Please choose the city.",
    invalid_service: "Please choose the service.", invalid_email: "Invalid email address.", invalid_date: "Invalid date.",
    invalid_description: "Description is too long.", rate_limited: "We have received several requests from this number recently. We'll contact you soon, or message us on WhatsApp.",
    consent: "Please agree to be contacted about your request.", generic: "Could not send the request right now. Please try again or contact us on WhatsApp.",
    notConfigured: "The form is not available right now. Please contact us on WhatsApp or by phone.",
  },
} as const;

type Key = keyof typeof MSG.ar;

export async function submitSiteVisit(_: SubmitState, fd: FormData): Promise<SubmitState> {
  const lang = fd.get("lang") === "en" ? "en" : "ar";
  const m = MSG[lang];
  // React يفرّغ النموذج بعد كل إرسال: نُرجع ما كتبه العميل حتى لا يضطر لإعادة كتابته عند الخطأ
  const values: Record<string, string> = {};
  fd.forEach((v, k) => { if (typeof v === "string" && !k.startsWith("$") && k !== "website" && k !== "ts") values[k] = v.slice(0, 2000); });
  const fail = (error: string, field?: string): SubmitState => ({ error, field, values, at: Date.now() });
  // مصيدة الروبوتات: حقل مخفي لا يملؤه البشر، وإرسال أسرع من 3 ثوانٍ
  if (String(fd.get("website") ?? "") !== "") return { ok: "R-0000-00000" };
  const ts = Number(fd.get("ts"));
  if (!Number.isFinite(ts) || Date.now() - ts < 3000) return fail(m.generic);
  if (fd.get("consent") !== "on") return fail(m.consent, "consent");
  if (!isConfigured()) return fail(m.notConfigured);

  const s = (k: string, max: number) => {
    const v = fd.get(k);
    return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
  };
  const city = s("city", 60) === "__other" ? s("city_other", 60) : s("city", 60);
  const date = s("preferred_date", 10);

  const { data, error } = await createAnonClient().rpc("submit_site_visit_request", {
    p_name: s("name", 120),
    p_phone: s("phone", 20),
    p_city: city,
    p_service: s("service", 20),
    p_description: s("description", 2000),
    p_preferred_date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    p_email: s("email", 160),
  });
  if (error) {
    const key = (Object.keys(m) as Key[]).find((k) => error.message?.includes(k));
    if (!key) console.error("site-visit submit failed", error.code, (await headers()).get("x-vercel-id"));
    return fail(key ? m[key] : m.generic, key?.replace("invalid_", ""));
  }
  // تنبيه فوري لبريد الشركة بطلب جديد (إن كان البريد مفعّلاً) — لا يؤثر على العميل إن فشل
  if (emailConfigured()) {
    const res = await sendEmail(process.env.NOTIFY_TO || process.env.SMTP_USER!, `طلب معاينة جديد ${String(data)} — ${s("name", 120) ?? ""}`, [
      `وصل طلب معاينة جديد من الموقع برقم ${String(data)}.`,
      `الاسم: ${s("name", 120) ?? "—"} — الجوال: ${s("phone", 20) ?? "—"} — المدينة: ${city ?? "—"}`,
      `الخدمة: ${s("service", 20) ?? "—"}`,
      s("description", 600) ? `الوصف: ${s("description", 600)}` : "",
      "افتح لوحة الإدارة ← الطلبات للمتابعة.",
    ].filter(Boolean));
    if (!res.ok) console.error("new-request email failed", res.error.slice(0, 120));
  }
  return { ok: String(data) };
}
