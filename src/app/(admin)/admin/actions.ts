"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireStaff } from "@/lib/staff";
import { dictFor, getDict } from "@/lib/i18n";
import { dbError, isUuid, oneOf, SERVICES, SOURCES, STATUSES, str } from "@/lib/util";
import { AUTO_EMAIL_STATUSES, emailConfigured, logNotification, sendEmail, statusLines } from "@/lib/notify";
import { DEFAULT_CONTRACT_TERMS, DEFAULT_PAYMENT_TERMS } from "@/lib/contract-template";

export type FormState = { error?: string; ok?: string; values?: Record<string, string>; at?: number } | undefined;

/** يحفظ ما كتبه المستخدم حتى يعود للنموذج عند الخطأ (React 19 يعيد ضبط النموذج بعد كل إرسال) */
function submitted(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  fd.forEach((v, k) => { if (typeof v === "string" && !k.startsWith("$")) out[k] = v; });
  return out;
}

/** تحويل الأرقام العربية/الفارسية إلى لاتينية (لوحة مفاتيح الآيفون بالعربي) */
function latinDigits(v: string | null): string | null {
  if (v === null) return null;
  return v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** قيم سجل من القاعدة كنصوص للنموذج */
function asValues(row: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) out[k] = v === null || v === undefined ? "" : String(v);
  return out;
}

// ------------------------------------------------------------------ اللغة
export async function setLanguage(formData: FormData) {
  const lang = formData.get("lang") === "en" ? "en" : "ar";
  (await cookies()).set("lang", lang, { path: "/admin", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", secure: true, httpOnly: true });
  const back = String(formData.get("back") ?? "/admin");
  redirect(back.startsWith("/admin") ? back : "/admin");
}

// ------------------------------------------------------------------ الدخول
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

export async function signIn(_: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getDict();
  const email = str(formData, "email", 160);
  const password = typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  if (!email || !password) return { error: t.auth.invalid };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status === 429) return { error: t.auth.tooMany };
    if (/confirm/i.test(error.message)) return { error: t.auth.unconfirmed };
    return { error: t.auth.invalid };
  }
  const next = String(formData.get("next") ?? "");
  redirect(next.startsWith("/admin/") && !next.startsWith("//") ? next : "/admin");
}

export async function signUp(_: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getDict();
  const email = str(formData, "email", 160);
  const fullName = str(formData, "full_name", 120) ?? "";
  const password = typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  if (!email) return { error: t.errors.email };
  if (password.length < 10) return { error: t.auth.weak };
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name: fullName }, emailRedirectTo: `${await origin()}/admin/auth/confirm?next=/admin` },
  });
  if (error) return { error: error.status === 429 ? t.auth.tooMany : (/password/i.test(error.message) ? t.auth.weak : t.errors.generic) };
  return { ok: t.auth.signupDone };
}

export async function requestReset(_: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getDict();
  const email = str(formData, "email", 160);
  if (email) {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await origin()}/admin/auth/confirm?next=/admin/reset` });
  }
  // نفس الرسالة دائماً حتى لا نكشف أي البريد مسجّل
  return { ok: t.auth.resetSent };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getDict();
  const password = typeof formData.get("password") === "string" ? String(formData.get("password")) : "";
  if (password.length < 10) return { error: t.auth.weak };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: /weak|password/i.test(error.message) ? t.auth.weak : t.errors.generic };
  return { ok: t.auth.passwordUpdated };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

// ------------------------------------------------------------------ العملاء
const CLIENT_FIELDS = "id, type, name, contact_person, phone, email, city, vat_number, cr_number, building_number, street_name, district, postal_code, additional_number, notes, updated_at";

function clientPayload(fd: FormData) {
  const num = (k: string, max: number) => latinDigits(str(fd, k, max))?.replace(/\s/g, "") || null;
  return {
    type: oneOf(["individual", "company"] as const, fd.get("type")) ?? "individual",
    name: str(fd, "name", 160) ?? "",
    contact_person: str(fd, "contact_person", 120),
    phone: num("phone", 20) ?? "",
    email: str(fd, "email", 160),
    city: str(fd, "city", 60),
    vat_number: num("vat_number", 30),
    cr_number: num("cr_number", 20),
    building_number: num("building_number", 10),
    street_name: str(fd, "street_name", 120),
    district: str(fd, "district", 120),
    postal_code: num("postal_code", 10),
    additional_number: num("additional_number", 10),
    notes: str(fd, "notes", 4000),
  };
}

export async function saveClient(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireStaff();
  const { t } = await getDict();
  const values = submitted(fd);
  const id = String(fd.get("id") ?? "");
  const payload = clientPayload(fd);
  if (payload.name.length < 2) return { error: `${t.client.name}: ${t.common.required}`, values, at: Date.now() };
  if (!payload.phone) return { error: t.errors.phone, values, at: Date.now() };
  if (id) {
    if (!isUuid(id)) return { error: t.errors.notFound, values, at: Date.now() };
    // نُرجع السجل بعد الحفظ لنعرض ما في القاعدة فعلاً (مثل الجوال بعد توحيد صيغته)
    const { data, error } = await supabase.from("clients").update(payload).eq("id", id).select(CLIENT_FIELDS).maybeSingle();
    if (error) return { error: dbError(error, t), values, at: Date.now() };
    if (!data) return { error: t.errors.forbidden, values, at: Date.now() }; // RLS منع التعديل أو السجل محذوف
    revalidatePath(`/admin/clients/${id}`);
    revalidatePath("/admin/clients");
    return { ok: t.common.saved, values: asValues(data), at: Date.now() };
  }
  const { data, error } = await supabase.from("clients").insert(payload).select("id").single();
  if (error) return { error: dbError(error, t), values, at: Date.now() };
  revalidatePath("/admin/clients");
  redirect(`/admin/clients/${data.id}?saved=1`);
}

export async function deleteClient(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) redirect("/admin/clients");
  const { error, count } = await supabase.from("clients").delete({ count: "exact" }).eq("id", id);
  if (error) redirect(`/admin/clients/${id}?err=${error.code === "23503" ? "has_requests" : "generic"}`);
  if (!count) redirect(`/admin/clients/${id}?err=forbidden`);
  redirect("/admin/clients?deleted=1");
}

// ------------------------------------------------------------------ الطلبات
export async function createRequest(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireStaff();
  const { t } = await getDict();
  const values = submitted(fd);
  const service = oneOf(SERVICES, fd.get("service"));
  const source = oneOf(SOURCES, fd.get("source")) ?? "phone";
  const city = str(fd, "city", 60);
  const phone = str(fd, "phone", 20);
  const name = str(fd, "name", 160);
  let clientId = String(fd.get("client_id") ?? "");
  if (!service || !city || city.length < 2) return { error: t.errors.validation, values, at: Date.now() };

  if (!isUuid(clientId)) {
    if (!phone) return { error: t.errors.phone, values, at: Date.now() };
    const { data: norm } = await supabase.rpc("normalize_phone", { p: phone });
    const { data: existing } = await supabase.from("clients").select("id").eq("phone", norm ?? phone).maybeSingle();
    if (existing) clientId = existing.id;
    else {
      if (!name || name.length < 2) return { error: `${t.req.clientName}: ${t.common.required}` };
      const { data: c, error } = await supabase.from("clients").insert({ name, phone, city }).select("id").single();
      if (error) return { error: dbError(error, t), values, at: Date.now() };
      clientId = c.id;
    }
  }
  const { data: client } = await supabase.from("clients").select("id, phone").eq("id", clientId).maybeSingle();
  if (!client) return { error: t.errors.notFound, values, at: Date.now() };

  const { data, error } = await supabase.from("requests").insert({
    client_id: client.id, service, source, city, phone: phone ?? client.phone,
    description: str(fd, "description", 4000),
    site_location: str(fd, "site_location", 300),
    preferred_date: str(fd, "preferred_date", 10),
  }).select("id").single();
  if (error) return { error: dbError(error, t), values, at: Date.now() };
  redirect(`/admin/requests/${data.id}?saved=1`);
}

export async function updateRequest(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireStaff();
  const { t } = await getDict();
  const values = submitted(fd);
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) return { error: t.errors.notFound, values, at: Date.now() };
  const service = oneOf(SERVICES, fd.get("service"));
  const city = str(fd, "city", 60);
  const assigned = String(fd.get("assigned_to") ?? "");
  if (!service || !city) return { error: t.errors.validation, values, at: Date.now() };
  const { error, count } = await supabase.from("requests").update({
    service, city,
    phone: str(fd, "phone", 20) ?? undefined,
    description: str(fd, "description", 4000),
    site_location: str(fd, "site_location", 300),
    preferred_date: str(fd, "preferred_date", 10),
    assigned_to: isUuid(assigned) ? assigned : null,
  }, { count: "exact" }).eq("id", id);
  if (error) return { error: dbError(error, t), values, at: Date.now() };
  if (!count) return { error: t.errors.forbidden, values, at: Date.now() };
  revalidatePath(`/admin/requests/${id}`);
  return { ok: t.common.saved, values, at: Date.now() };
}

export async function setRequestStatus(fd: FormData) {
  const { supabase } = await requireStaff();
  const id = String(fd.get("id") ?? "");
  const status = oneOf(STATUSES, fd.get("status"));
  if (!isUuid(id) || !status) redirect("/admin/requests");
  const { error } = await supabase.from("requests").update({ status }).eq("id", id);
  if (error) redirect(`/admin/requests/${id}?err=status`);
  const mail = await notifyStatus(supabase, id, status);
  revalidatePath(`/admin/requests/${id}`);
  revalidatePath("/admin");
  redirect(`/admin/requests/${id}?status=1${mail ? `&mail=${mail}` : ""}`);
}

/** بريد تلقائي للعميل عند تغيير الحالة — يُسجَّل في سجل الإشعارات ولا يوقف العملية إن فشل */
async function notifyStatus(supabase: Awaited<ReturnType<typeof createClient>>, id: string, status: string): Promise<string | null> {
  if (!AUTO_EMAIL_STATUSES.includes(status)) return null;
  const { data: r } = await supabase.from("requests").select("request_no, clients(name, email)").eq("id", id).maybeSingle();
  if (!r) return null;
  const c = r.clients as unknown as { name: string; email: string | null } | null;
  const label = dictFor("ar").status[status as keyof ReturnType<typeof dictFor>["status"]];
  const subject = `تحديث طلبك ${r.request_no}: ${label}`;
  if (!c?.email || !emailConfigured()) {
    await logNotification(supabase, { request_id: id, channel: "email", recipient: c?.email ?? null, subject, status: "skipped", error: !c?.email ? "no_email" : "not_configured" });
    return null;
  }
  const lines = statusLines(c.name, r.request_no, label, status);
  const res = await sendEmail(c.email, subject, lines);
  await logNotification(supabase, { request_id: id, channel: "email", recipient: c.email, subject, body: lines.join("\n"), status: res.ok ? "sent" : "failed", error: res.ok ? null : res.error });
  return res.ok ? "sent" : "failed";
}

// ------------------------------------------------------------------ العقود
export async function createContract(fd: FormData) {
  const { supabase, staff } = await requireStaff();
  const requestId = String(fd.get("request_id") ?? "");
  if (!isUuid(requestId)) redirect("/admin/requests");
  const [{ data: r }, { data: org }] = await Promise.all([
    supabase.from("requests").select("id, request_no, client_id, service, city, description, site_location, preferred_date").eq("id", requestId).maybeSingle(),
    supabase.from("organizations").select("contract_terms").eq("id", staff.organization_id!).maybeSingle(),
  ]);
  if (!r) redirect("/admin/requests");
  const ar = dictFor("ar");
  const { data, error } = await supabase.from("contracts").insert({
    request_id: r.id,
    client_id: r.client_id,
    title: `عقد ${ar.service[r.service as keyof typeof ar.service] ?? "أعمال مقاولات"} — ${r.city}`.slice(0, 200),
    scope: r.description,
    site_location: r.site_location,
    city: r.city,
    start_date: r.preferred_date,
    payment_terms: DEFAULT_PAYMENT_TERMS,
    terms: org?.contract_terms?.trim() || DEFAULT_CONTRACT_TERMS,
  }).select("id").single();
  if (error || !data) redirect(`/admin/requests/${requestId}?err=contract`);
  revalidatePath("/admin/contracts");
  redirect(`/admin/contracts/${data.id}?new=1`);
}

const CONTRACT_FIELDS = "id, title, scope, site_location, city, start_date, duration_days, contract_value, payment_terms, terms";

export async function saveContract(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireStaff();
  const t = dictFor((await getDict()).lang);
  const values = submitted(fd);
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) return { error: t.errors.notFound, values, at: Date.now() };
  const title = str(fd, "title", 200);
  const terms = str(fd, "terms", 20000);
  if (!title) return { error: `${t.contract.contractTitle}: ${t.common.required}`, values, at: Date.now() };
  if (!terms || terms.length < 10) return { error: `${t.contract.terms}: ${t.common.required}`, values, at: Date.now() };
  const num = (k: string) => { const v = latinDigits(str(fd, k, 20))?.replace(/[,\s٬]/g, ""); return v ? Number(v) : null; };
  const value = num("contract_value");
  const days = num("duration_days");
  if ((value !== null && (!Number.isFinite(value) || value < 0)) || (days !== null && (!Number.isInteger(days) || days < 1 || days > 3650)))
    return { error: t.errors.validation, values, at: Date.now() };
  const { data, error } = await supabase.from("contracts").update({
    title, terms,
    scope: str(fd, "scope", 8000),
    site_location: str(fd, "site_location", 300),
    city: str(fd, "city", 60),
    start_date: str(fd, "start_date", 10),
    duration_days: days,
    contract_value: value,
    payment_terms: str(fd, "payment_terms", 4000),
  }).eq("id", id).select(CONTRACT_FIELDS).maybeSingle();
  if (error) return { error: error.message.includes("بعد إصداره") ? t.contract.locked : dbError(error, t), values, at: Date.now() };
  if (!data) return { error: t.errors.forbidden, values, at: Date.now() };
  revalidatePath(`/admin/contracts/${id}`);
  revalidatePath("/admin/contracts");
  return { ok: t.common.saved, values: asValues(data), at: Date.now() };
}

export async function setContractStatus(fd: FormData) {
  const { supabase } = await requireStaff();
  const id = String(fd.get("id") ?? "");
  const to = oneOf(["issued", "signed", "cancelled"] as const, fd.get("to"));
  if (!isUuid(id) || !to) redirect("/admin/contracts");
  const { data, error } = await supabase.from("contracts").update({ status: to }).eq("id", id).select("request_id").maybeSingle();
  if (error || !data) redirect(`/admin/contracts/${id}?err=1`);
  // عند توقيع العقد يتحول الطلب إلى «تم التعاقد» تلقائياً (ويصل العميل بريد إن كان مفعّلاً)
  if (to === "signed") {
    const { data: r } = await supabase.from("requests").select("status").eq("id", data.request_id).maybeSingle();
    if (r && r.status !== "contracted") {
      const { error: e2 } = await supabase.from("requests").update({ status: "contracted" }).eq("id", data.request_id);
      if (!e2) await notifyStatus(supabase, data.request_id, "contracted");
    }
    revalidatePath(`/admin/requests/${data.request_id}`);
  }
  revalidatePath(`/admin/contracts/${id}`);
  revalidatePath("/admin/contracts");
  redirect(`/admin/contracts/${id}?done=${to}`);
}

export async function deleteContract(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) redirect("/admin/contracts");
  const { error, count } = await supabase.from("contracts").delete({ count: "exact" }).eq("id", id);
  if (error || !count) redirect(`/admin/contracts/${id}?err=1`);
  revalidatePath("/admin/contracts");
  redirect("/admin/contracts?deleted=1");
}

export async function deleteRequest(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) redirect("/admin/requests");
  // نحذف ملفات المرفقات من التخزين أولاً ثم السجل (المرفقات في القاعدة تُحذف تلقائياً مع الطلب)
  const { data: files } = await supabase.from("attachments").select("storage_path").eq("request_id", id);
  if (files?.length) await supabase.storage.from("attachments").remove(files.map((f) => f.storage_path));
  const { error, count } = await supabase.from("requests").delete({ count: "exact" }).eq("id", id);
  if (error || !count) redirect(`/admin/requests/${id}?err=forbidden`);
  redirect("/admin/requests?deleted=1");
}

export async function addNote(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireStaff();
  const { t } = await getDict();
  const values = submitted(fd);
  const requestId = String(fd.get("request_id") ?? "");
  const body = str(fd, "body", 4000);
  if (!isUuid(requestId) || !body) return { error: t.errors.validation, values, at: Date.now() };
  const { error } = await supabase.from("request_notes").insert({ request_id: requestId, body });
  if (error) return { error: dbError(error, t), values, at: Date.now() };
  revalidatePath(`/admin/requests/${requestId}`);
  return { ok: t.common.saved };
}

export async function deleteNote(fd: FormData) {
  const { supabase } = await requireStaff();
  const id = String(fd.get("id") ?? "");
  const requestId = String(fd.get("request_id") ?? "");
  if (isUuid(id)) await supabase.from("request_notes").delete().eq("id", id);
  redirect(isUuid(requestId) ? `/admin/requests/${requestId}` : "/admin/requests");
}

export async function deleteAttachment(fd: FormData) {
  const { supabase } = await requireStaff();
  const id = String(fd.get("id") ?? "");
  const requestId = String(fd.get("request_id") ?? "");
  if (isUuid(id)) {
    const { data } = await supabase.from("attachments").select("storage_path").eq("id", id).maybeSingle();
    if (data) {
      const { error } = await supabase.from("attachments").delete().eq("id", id);
      if (!error) await supabase.storage.from("attachments").remove([data.storage_path]);
    }
  }
  redirect(isUuid(requestId) ? `/admin/requests/${requestId}` : "/admin/requests");
}

// ------------------------------------------------------------------ الموظفون (المدير)
export async function inviteStaff(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase } = await requireAdmin();
  const { t } = await getDict();
  const email = str(fd, "email", 160);
  const role = oneOf(["admin", "staff"] as const, fd.get("role")) ?? "staff";
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: t.errors.email };
  const { error } = await supabase.from("staff_invitations").insert({ email, role, full_name: str(fd, "full_name", 120) });
  if (error) return { error: error.code === "23505" ? t.errors.validation : dbError(error, t) };
  revalidatePath("/admin/team");
  return { ok: t.common.saved };
}

export async function revokeInvite(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(fd.get("id") ?? "");
  if (isUuid(id)) await supabase.from("staff_invitations").delete().eq("id", id);
  redirect("/admin/team");
}

export async function updateStaff(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const op = String(fd.get("op") ?? "");
  const patch =
    op === "activate" ? { is_active: true } :
    op === "deactivate" ? { is_active: false } :
    op === "admin" ? { role: "admin" } :
    op === "staff" ? { role: "staff" } : null;
  if (!isUuid(id) || !patch) redirect("/admin/team");
  const { error } = await supabase.from("profiles").update(patch).eq("id", id);
  if (error) redirect(`/admin/team?err=${error.message.includes("مدير نشط") ? "last_admin" : error.message.includes("بنفسك") ? "self" : "generic"}`);
  redirect("/admin/team?saved=1");
}

// ------------------------------------------------------------------ بيانات الشركة (المدير)
export async function saveCompany(_: FormState, fd: FormData): Promise<FormState> {
  const { supabase, staff } = await requireAdmin();
  const t = dictFor((await getDict()).lang);
  const legal = str(fd, "legal_name_ar", 200);
  if (!legal) return { error: `${t.company.legalAr}: ${t.common.required}` };
  const { error, count } = await supabase.from("organizations").update({
    legal_name_ar: legal,
    legal_name_en: str(fd, "legal_name_en", 200),
    cr_number: str(fd, "cr_number", 10),
    vat_number: str(fd, "vat_number", 15),
    phone: str(fd, "phone", 20),
    email: str(fd, "email", 160),
    website: str(fd, "website", 200),
    building_number: str(fd, "building_number", 4),
    street_name: str(fd, "street_name", 120),
    district: str(fd, "district", 120),
    city: str(fd, "city", 60),
    postal_code: str(fd, "postal_code", 5),
    additional_number: str(fd, "additional_number", 4),
    bank_name: str(fd, "bank_name", 120),
    iban: str(fd, "iban", 24)?.replace(/\s/g, "").toUpperCase() ?? null,
    ...(fd.has("contract_terms") ? { contract_terms: str(fd, "contract_terms", 20000) } : {}),
  }, { count: "exact" }).eq("id", staff.organization_id!);
  if (error) return { error: dbError(error, t) };
  if (!count) return { error: t.errors.forbidden };
  revalidatePath("/admin/company");
  return { ok: t.common.saved };
}
