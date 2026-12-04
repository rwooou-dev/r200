import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { AuthCard } from "../AuthCard";
import { ForgotForm } from "../forms";

export const metadata = { title: "استعادة كلمة المرور" };

export default async function ForgotPage() {
  const { t } = await getDict();
  return (
    <AuthCard title={t.auth.forgotTitle} back="/admin/forgot">
      <ForgotForm l={t.auth} />
      <div className="links"><Link href="/admin/login">{t.auth.haveAccount}</Link></div>
    </AuthCard>
  );
}
