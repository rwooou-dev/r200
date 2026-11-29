import type { Dict, Lang } from "@/lib/i18n";

export const STATUSES = ["new", "contacted", "site_visit", "quoted", "contracted", "lost"] as const;
export const SERVICES = ["demolition", "excavation", "structural", "finishing", "other"] as const;
export const SOURCES = ["website", "whatsapp", "phone", "walk_in", "referral", "other"] as const;
export type Status = (typeof STATUSES)[number];
export type Service = (typeof SERVICES)[number];
export type Source = (typeof SOURCES)[number];

export const PAGE_SIZE = 25;

export function fmtDate(v: string | null | undefined, lang: Lang, withTime = true) {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ar-SA-u-ca-gregory-nu-latn", {
    timeZone: "Asia/Riyadh",
    year: "numeric", month: "short", day: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(d);
}

/** نص آمن للبحث داخل فلتر PostgREST (or=...) — يحذف الرموز التي تغيّر بنية الاستعلام. */
export function cleanSearch(q: string | undefined | null) {
  return (q ?? "").replace(/[,()*%\\:"'.]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

/** ترجمة أخطاء قاعدة البيانات إلى رسالة مفهومة للمستخدم. */
export function dbError(err: { code?: string; message?: string } | null | undefined, t: Dict): string {
  if (!err) return t.errors.generic;
  const m = err.message ?? "";
  if (err.code === "23505" && m.includes("phone")) return t.client.duplicatePhone;
  if (err.code === "23503" && m.includes("requests")) return t.client.hasRequests;
  if (err.code === "42501" || m.includes("row-level security")) {
    if (m.includes("مدير نشط")) return t.team.lastAdmin;
    if (m.includes("بنفسك")) return t.team.self;
    return t.errors.forbidden;
  }
  if (err.code === "23514") {
    if (m.includes("vat")) return t.errors.vat;
    if (m.includes("cr_number")) return t.errors.cr;
    if (m.includes("phone")) return t.errors.phone;
    if (m.includes("email")) return t.errors.email;
    if (m.includes("iban")) return t.errors.iban;
    if (m.includes("postal")) return t.errors.postal;
    if (m.includes("building")) return t.errors.building;
    if (m.includes("additional")) return t.errors.additional;
    return t.errors.validation;
  }
  if (err.code === "22P02" || err.code === "22023" || err.code === "22007") return t.errors.validation;
  return t.errors.generic;
}

export function str(fd: FormData, key: string, max = 500): string | null {
  const v = fd.get(key);
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s ? s.slice(0, max) : null;
}

export function isUuid(v: string | undefined | null): v is string {
  return !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

export function oneOf<T extends readonly string[]>(list: T, v: unknown): T[number] | null {
  return typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T[number]) : null;
}
