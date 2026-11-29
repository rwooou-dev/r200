import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/util";

// تنزيل مرفق: يتحقق RLS من الصلاحية، ثم رابط مؤقت لمدة 60 ثانية فقط
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return new NextResponse("Not found", { status: 404 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { data: file } = await supabase.from("attachments").select("storage_path, file_name").eq("id", id).maybeSingle();
  if (!file) return new NextResponse("Not found", { status: 404 });
  const { data, error } = await supabase.storage.from("attachments").createSignedUrl(file.storage_path, 60, { download: file.file_name });
  if (error || !data) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "no-store" } });
}
