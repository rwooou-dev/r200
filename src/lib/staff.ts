import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Staff = {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "staff";
  is_active: boolean;
  organization_id: string | null;
};

/** الموظف الحالي (يُتحقق منه لدى Supabase) — مرة واحدة لكل طلب. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, staff: null as Staff | null };
  const { data } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, is_active, organization_id")
    .eq("id", user.id)
    .maybeSingle();
  return { supabase, user, staff: (data as Staff | null) ?? null };
});

/** يتطلب موظفاً مفعّلاً؛ وإلا يحوّل لصفحة الدخول أو «بانتظار التفعيل». */
export async function requireStaff() {
  const s = await getSession();
  if (!s.user) redirect("/admin/login");
  if (!s.staff || !s.staff.is_active || !s.staff.organization_id) redirect("/admin/pending");
  return { supabase: s.supabase, staff: s.staff };
}

export async function requireAdmin() {
  const s = await requireStaff();
  if (s.staff.role !== "admin") redirect("/admin?denied=1");
  return s;
}
