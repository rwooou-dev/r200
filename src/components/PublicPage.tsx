import { LogoMark } from "@/components/Logo";
import { SiteVisitForm } from "@/components/SiteVisitForm";

const C = {
  ar: { name: "ساحل البحر الأحمر", sub: "للمقاولات العامة", home: "/", back: "العودة للموقع", other: "EN", otherHref: "/en/request",
        title: "اطلب معاينة لموقعك", lead: "اترك بياناتك وسيتواصل معك فريقنا لتحديد موعد المعاينة. نخدم عملاءنا في مختلف مناطق المملكة العربية السعودية، ومدننا الرئيسية الرياض والمدينة المنورة.",
        cr: "س.ت", rights: "شركة ساحل البحر الأحمر للمقاولات العامة" },
  en: { name: "Sahel Red Sea", sub: "General Contracting", home: "/en/", back: "Back to website", other: "عربي", otherHref: "/request",
        title: "Book a site survey", lead: "Leave your details and our team will contact you to schedule the survey. We serve clients across all regions of the Kingdom of Saudi Arabia, with Riyadh and Madinah as our main cities.",
        cr: "C.R.", rights: "Sahel Red Sea General Contracting Co." },
};

export function PublicPage({ lang }: { lang: "ar" | "en" }) {
  const c = C[lang];
  return (
    <>
      <header><div className="wrap hbar">
        <a className="brand" href={c.home}><LogoMark id="lg-pub" /><div><div className="brand-name">{c.name}</div><div className="brand-sub">{c.sub}</div></div></a>
        <nav className="sv-nav"><a href={c.home}>{c.back}</a><a className="lang" href={c.otherHref} hrefLang={lang === "ar" ? "en" : "ar"}>{c.other}</a></nav>
      </div></header>
      <main className="sv-main">
        <div className="wrap sv-wrap">
          <div className="head" style={{ marginBottom: 26 }}>
            <div className="eyebrow">{lang === "ar" ? "طلب معاينة" : "Site survey"}</div>
            <h1 className="sv-title">{c.title}</h1>
            <p>{c.lead}</p>
          </div>
          <div className="sv-card"><SiteVisitForm lang={lang} /></div>
        </div>
      </main>
      <footer className="sv-footer"><div className="wrap">© {new Date().getFullYear()} {c.rights} — {c.cr} <span className="ltr">1010368624</span></div></footer>
    </>
  );
}
