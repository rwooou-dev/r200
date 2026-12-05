import "server-only";
import nodemailer from "nodemailer";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * إشعارات البريد عبر Gmail SMTP (مجاني).
 * الأسرار تُضاف فقط في Vercel → Settings → Environment Variables:
 *   SMTP_USER  = بريد الشركة (مثل trustbuild.sa@gmail.com)
 *   SMTP_PASS  = «كلمة مرور التطبيقات» من حساب Google (ليست كلمة مرور البريد)
 *   NOTIFY_TO  = (اختياري) بريد يستقبل تنبيه الطلبات الجديدة؛ الافتراضي SMTP_USER
 * إن لم تُضف، تبقى المنصة تعمل ويُسجَّل الإشعار «لم يُرسل».
 */
export function emailConfigured() {
  return !!process.env.SMTP_USER && !!process.env.SMTP_PASS;
}

let transport: nodemailer.Transporter | null = null;
function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT || 465),
      secure: Number(process.env.SMTP_PORT || 465) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
    });
  }
  return transport;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function html(lines: string[]) {
  return `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:15px;line-height:1.9;color:#161412;max-width:560px">
<div style="border-bottom:3px solid #C9A45C;padding-bottom:8px;margin-bottom:14px;font-weight:bold;font-size:17px">شركة ساحل البحر الأحمر للمقاولات العامة</div>
${lines.map((l) => `<p style="margin:0 0 10px">${esc(l)}</p>`).join("\n")}
<p style="margin-top:18px;color:#7a6f60;font-size:13px">هذه رسالة آلية، للاستفسار تواصل معنا بالرد على هذا البريد أو عبر واتساب.</p></div>`;
}

export async function sendEmail(to: string, subject: string, lines: string[]): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!emailConfigured()) return { ok: false, error: "not_configured" };
  try {
    await getTransport().sendMail({
      from: { name: "ساحل البحر الأحمر للمقاولات", address: process.env.SMTP_USER! },
      to, subject, text: lines.join("\n\n"), html: html(lines),
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e instanceof Error ? e.message : String(e)).slice(0, 400) };
  }
}

/** نص رسالة تحديث حالة الطلب للعميل (يُستخدم للبريد وواتساب) */
export const STATUS_MESSAGE: Record<string, string> = {
  new: "استلمنا طلبك وسيتواصل معك فريقنا قريباً.",
  contacted: "تم التواصل بخصوص طلبك، ونحن نتابع معك الخطوات التالية.",
  site_visit: "تم تحديد معاينة لموقع مشروعك، وسيتواصل معك المهندس لتأكيد الموعد.",
  quoted: "عرض السعر الخاص بطلبك أصبح جاهزاً، وسنرسله لك أو نناقشه معك.",
  contracted: "تم التعاقد على مشروعك، شكراً لثقتك بنا.",
  lost: "تم إغلاق طلبك. يسعدنا خدمتك في أي وقت.",
};
/** الحالات التي يُرسل فيها بريد تلقائي للعميل */
export const AUTO_EMAIL_STATUSES = ["contacted", "site_visit", "quoted", "contracted"];

export function statusLines(name: string, requestNo: string, statusLabel: string, status: string) {
  return [
    `مرحباً ${name}،`,
    `تحديث على طلبك رقم ${requestNo}: ${statusLabel}.`,
    STATUS_MESSAGE[status] ?? "",
  ].filter(Boolean);
}

/** رابط واتساب برسالة جاهزة (الموظف يضغط إرسال بنفسه — مجاني) */
export function whatsappLink(phone: string, text: string) {
  const digits = phone.replace(/[^0-9]/g, "").replace(/^00/, "").replace(/^966/, "").replace(/^0/, "");
  return `https://wa.me/966${digits}?text=${encodeURIComponent(text)}`;
}

type Log = { request_id: string; channel: "email" | "whatsapp"; recipient: string | null; subject?: string | null; body?: string | null; status: "sent" | "failed" | "skipped" | "opened"; error?: string | null };

/** يسجّل الإشعار في سجل الطلب — لا يوقف العملية إن فشل التسجيل */
export async function logNotification(supabase: SupabaseClient, row: Log) {
  try { await supabase.from("notifications").insert(row); } catch { /* السجل ثانوي */ }
}
