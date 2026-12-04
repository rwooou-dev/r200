"use client";
import { useEffect } from "react";

// يظهر بدل صفحة الخطأ التقنية إذا تعذّر الاتصال بقاعدة البيانات أو حدث خطأ غير متوقع
export default function PanelError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("admin panel error", error.digest ?? error.message); }, [error]);
  const en = typeof document !== "undefined" && document.documentElement.lang === "en";
  return (
    <section className="card" role="alert" style={{ maxWidth: 560, margin: "40px auto", textAlign: "center" }}>
      <h2 style={{ justifyContent: "center" }}>{en ? "Something went wrong" : "تعذّر إكمال العملية"}</h2>
      <p className="muted" style={{ marginBottom: 18 }}>
        {en
          ? "The page could not be loaded. Check your connection and try again. Nothing you saved before was lost."
          : "لم نتمكن من تحميل الصفحة. تأكد من الاتصال ثم حاول مرة أخرى. البيانات المحفوظة سابقاً لم تتأثر."}
      </p>
      <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
        <button className="btn btn-gold" onClick={() => reset()}>{en ? "Try again" : "حاول مرة أخرى"}</button>
        <a className="btn btn-line" href="/admin">{en ? "Dashboard" : "الرئيسية"}</a>
      </div>
      {error.digest && <p className="muted" style={{ fontSize: 12, marginTop: 14 }} dir="ltr">ref: {error.digest}</p>}
    </section>
  );
}
