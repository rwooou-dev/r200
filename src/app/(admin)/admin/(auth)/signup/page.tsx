import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { AuthCard } from "../AuthCard";
import { SignupForm } from "../forms";

export const metadata = { title: "إنشاء حساب موظف" };

export default async function SignupPage() {
  const { t } = await getDict();
  return (
    <AuthCard title={t.auth.signupTitle} back="/admin/signup">
      <SignupForm l={t.auth} />
      <div className="links"><Link href="/admin/login">{t.auth.haveAccount}</Link></div>
    </AuthCard>
  );
}
