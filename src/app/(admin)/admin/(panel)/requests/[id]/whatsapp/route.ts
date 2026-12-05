import { NextResponse } from "next/server";
import { getSession } from "@/lib/staff";
import { dictFor } from "@/lib/i18n";
import { isUuid } from "@/lib/util";
import { logNotification, statusLines, whatsappLink } from "@/lib/notify";

/** يفتح واتساب برسالة تحديث جاهزة لحالة الطلب، ويسجّلها في سجل الإشعارات. الإرسال الفعلي يضغطه الموظف. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, staff } = await getSession();
  if (!staff?.is_active || !isUuid(id)) return NextResponse.redirect(new URL("/admin/login", req.url));
  const { data: r } = await supabase.from("requests").select("id, request_no, status, phone, clients(name)").eq("id", id).maybeSingle();
  if (!r) return NextResponse.redirect(new URL("/admin/requests", req.url));
  const name = (r.clients as unknown as { name: string } | null)?.name ?? "";
  const label = dictFor("ar").status[r.status as keyof ReturnType<typeof dictFor>["status"]];
  const text = [...statusLines(name, r.request_no, label, r.status), "شركة ساحل البحر الأحمر للمقاولات العامة"].join("\n");
  await logNotification(supabase, { request_id: r.id, channel: "whatsapp", recipient: r.phone, subject: label, body: text, status: "opened" });
  return NextResponse.redirect(whatsappLink(r.phone, text), { status: 303, headers: { "Cache-Control": "no-store" } });
}
