import { redirect } from "next/navigation";
import { getDict } from "@/lib/i18n";
import { getSession } from "@/lib/staff";
import { AuthCard } from "../AuthCard";
import { signOut } from "../../actions";

export const metadata = { title: "بانتظار التفعيل" };

export default async function PendingPage() {
  const { t } = await getDict();
  const { user, staff } = await getSession();
  if (!user) redirect("/admin/login");
  if (staff?.is_active && staff.organization_id) redirect("/admin");
  return (
    <AuthCard title={t.auth.pendingTitle} back="/admin/pending">
      <p className="alert alert-info">{t.auth.pendingBody}</p>
      <p className="muted" style={{ textAlign: "center", marginBottom: 14 }} dir="ltr">{user.email}</p>
      <form action={signOut}><button className="btn btn-line" style={{ width: "100%" }}>{t.nav.logout}</button></form>
    </AuthCard>
  );
}
