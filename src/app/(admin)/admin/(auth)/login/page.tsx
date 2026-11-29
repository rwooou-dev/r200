import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { AuthCard } from "../AuthCard";
import { LoginForm } from "../forms";

export const metadata = { title: "دخول الموظفين" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; err?: string }> }) {
  const { t } = await getDict();
  const sp = await searchParams;
  return (
    <AuthCard title={t.auth.title} back="/admin/login">
      {sp.err === "link" && <div className="alert alert-err">{t.errors.generic}</div>}
      <LoginForm l={t.auth} next={sp.next} />
      <div className="links">
        <Link href="/admin/forgot">{t.auth.forgot}</Link>
        <Link href="/admin/signup">{t.auth.signupLink}</Link>
        <a href="/" className="muted">← {t.nav.site}</a>
      </div>
    </AuthCard>
  );
}
