import { LogoMark } from "@/components/Logo";
import { getDict } from "@/lib/i18n";
import { isConfigured } from "@/lib/supabase/env";
import { setLanguage } from "../actions";

export async function AuthCard({ title, back, children }: { title: string; back: string; children: React.ReactNode }) {
  const { t, lang } = await getDict();
  return (
    <div className="auth-wrap">
      <main className="auth">
        <div className="logo">
          <LogoMark id="lg-auth" />
          <div><b>{t.brand}</b><small>{t.brandSub} — {t.panel}</small></div>
        </div>
        <h1>{title}</h1>
        {isConfigured() ? children : <div className="alert alert-info">{t.auth.notConfigured}</div>}
        <form action={setLanguage} className="lang-row">
          <input type="hidden" name="lang" value={lang === "ar" ? "en" : "ar"} />
          <input type="hidden" name="back" value={back} />
          <button type="submit">{t.langSwitch}</button>
        </form>
      </main>
    </div>
  );
}
