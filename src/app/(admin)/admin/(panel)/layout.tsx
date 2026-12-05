import { getDict } from "@/lib/i18n";
import { requireStaff } from "@/lib/staff";
import { isConfigured } from "@/lib/supabase/env";
import { LogoMark } from "@/components/Logo";
import { Icon } from "@/components/Icon";
import { redirect } from "next/navigation";
import { setLanguage, signOut } from "../actions";
import { BackInput, NavLinks, type NavItem } from "./Nav";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if (!isConfigured()) redirect("/admin/login");
  const { supabase, staff } = await requireStaff();
  const { t, lang } = await getDict();
  const { count: newCount } = await supabase.from("requests").select("id", { count: "exact", head: true }).eq("status", "new");
  const isAdmin = staff.role === "admin";

  const items: NavItem[] = [
    { href: "/admin", label: t.nav.dashboard, icon: "home" },
    { href: "/admin/requests", label: t.nav.requests, icon: "inbox", count: newCount ?? 0 },
    { href: "/admin/clients", label: t.nav.clients, icon: "users" },
    { href: "/admin/contracts", label: t.nav.contracts, icon: "file" },
    ...(isAdmin ? [
      { href: "sep", label: "s1", icon: "" },
      { href: "/admin/team", label: t.nav.team, icon: "team" },
      { href: "/admin/company", label: t.nav.company, icon: "building" },
      { href: "/admin/activity", label: t.nav.activity, icon: "log" },
    ] : []),
  ];

  const me = (
    <div className="me">
      <b>{staff.full_name || staff.email}</b>
      <span className="muted">{t.role[staff.role]}</span>
      <div className="row">
        <form action={setLanguage}>
          <input type="hidden" name="lang" value={lang === "ar" ? "en" : "ar"} />
          <BackInput />
          <button className="chip-btn" type="submit">{t.langSwitch}</button>
        </form>
        <a className="chip-btn" href="/" target="_blank" rel="noopener">{t.nav.site}</a>
        <form action={signOut}><button className="chip-btn" type="submit">{t.nav.logout}</button></form>
      </div>
    </div>
  );
  // معرّف تدرّج مختلف لكل نسخة: الشعار يظهر مرتين (القائمة الجانبية والشريط العلوي للجوال)،
  // ولو تكرر المعرّف لاختفت ألوان الشعار في الجوال لأن النسخة الأولى مخفية
  const brand = (id: string) => (
    <a href="/admin" className="logo">
      <LogoMark id={id} />
      <div><b>{t.brand}</b><small>{t.panel}</small></div>
    </a>
  );

  return (
    <div className="shell">
      <aside className="side">{brand("lg-side")}<NavLinks items={items} />{me}</aside>
      <header className="topbar-m">
        {brand("lg-top")}
        <details>
          <summary aria-label="Menu"><Icon name="menu" /></summary>
          <div className="drawer"><NavLinks items={items} />{me}</div>
        </details>
      </header>
      <main className="main">{children}</main>
    </div>
  );
}
