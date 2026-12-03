"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireStaff } from "@/lib/staff";
import { dictFor, getDict } from "@/lib/i18n";
import { dbError, isUuid, oneOf, SERVICES, SOURCES, STATUSES, str } from "@/lib/util";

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
  revalidatePath(`/admin/requests/${id}`);
  revalidatePath("/admin");
  redirect(`/admin/requests/${id}?status=1`);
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
  }, { count: "exact" }).eq("id", staff.organization_id!);
  if (error) return { error: dbError(error, t) };
  if (!count) return { error: t.errors.forbidden };
  revalidatePath("/admin/company");
  return { ok: t.common.saved };
}
