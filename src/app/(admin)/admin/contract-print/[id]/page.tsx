import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/staff";
import { isUuid } from "@/lib/util";
import { PrintButton } from "./PrintButton";
import "./print.css";

export const metadata = { title: "طباعة العقد" };

type P = Record<string, string | null | undefined>;

const gDate = (v: string | null | undefined) =>
  v ? new Intl.DateTimeFormat("ar-SA-u-ca-gregory-nu-latn", { timeZone: "Asia/Riyadh", year: "numeric", month: "long", day: "numeric" }).format(new Date(v)) : "................";
const hDate = (v: string | null | undefined) =>
  v ? new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", { timeZone: "Asia/Riyadh", year: "numeric", month: "long", day: "numeric" }).format(new Date(v)) : "";

function address(p: P) {
  return [p.building_number && `مبنى ${p.building_number}`, p.street_name, p.district, p.city, p.postal_code && `ر.ب ${p.postal_code}`, p.additional_number && `إضافي ${p.additional_number}`]
    .filter(Boolean).join("، ") || "................";
}

/** نسخة العقد للطباعة أو الحفظ PDF من المتصفح (عربي، من اليمين لليسار) */
export default async function ContractPrint({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, staff } = await requireStaff();
  const { data: c } = await supabase.from("contracts").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  // بعد الإصدار نستخدم بيانات الطرفين المجمدة لحظة الإصدار، وقبله البيانات الحالية
  let client = c.client_snapshot as P | null;
  let org = c.company_snapshot as P | null;
  if (!client || !org) {
    const [{ data: cl }, { data: o }] = await Promise.all([
      supabase.from("clients").select("*").eq("id", c.client_id).maybeSingle(),
      supabase.from("organizations").select("*").eq("id", staff.organization_id!).maybeSingle(),
    ]);
    client = cl as P | null; org = o as P | null;
  }
  client ??= {}; org ??= {};
  const isCompany = client.type === "company";
  const value = c.contract_value != null ? `${Number(c.contract_value).toLocaleString("en-US", { minimumFractionDigits: 2 })} ريال سعودي` : "حسب الاتفاق";
  const dateRef = c.issued_at ?? c.created_at;

  return (
    <div className="ct-wrap" dir="rtl" lang="ar">
      <div className="ct-tools no-print">
        <PrintButton />
        <span>للحفظ كملف PDF اختر «حفظ كـ PDF» من نافذة الطباعة.</span>
      </div>
      <article className={`ct-page${c.status === "draft" ? " is-draft" : ""}${c.status === "cancelled" ? " is-cancelled" : ""}`}>
        <header className="ct-head">
          <div>
            <div className="ct-co">{org.legal_name_ar}</div>
            {org.legal_name_en && <div className="ct-co-en" dir="ltr">{org.legal_name_en}</div>}
            <div className="ct-meta">
              {org.cr_number && <>س.ت: <b dir="ltr">{org.cr_number}</b> </>}
              {org.vat_number && <>· الرقم الضريبي: <b dir="ltr">{org.vat_number}</b> </>}
              {org.phone && <>· هاتف: <b dir="ltr">{org.phone}</b></>}
            </div>
          </div>
          <div className="ct-no">
            <div>رقم العقد</div><b dir="ltr">{c.contract_no}</b>
            <div>التاريخ: {gDate(dateRef)}</div>
            {hDate(dateRef) && <div>الموافق: {hDate(dateRef)}</div>}
          </div>
        </header>

        <h1 className="ct-title">{c.title}</h1>
        {c.status === "draft" && <p className="ct-flag">مسودة — غير صالحة للتوقيع قبل الإصدار</p>}
        {c.status === "cancelled" && <p className="ct-flag">عقد ملغى</p>}

        <p>إنه في يوم {gDate(dateRef)} تم الاتفاق بين كل من:</p>
        <table className="ct-parties">
          <tbody>
            <tr><th>الطرف الأول (المقاول)</th><td>
              <b>{org.legal_name_ar}</b>، سجل تجاري رقم <span dir="ltr">{org.cr_number ?? "........"}</span>
              {org.vat_number && <>، الرقم الضريبي <span dir="ltr">{org.vat_number}</span></>}
              <br />العنوان: {address(org)}{org.email && <> — البريد: <span dir="ltr">{org.email}</span></>}
            </td></tr>
            <tr><th>الطرف الثاني (العميل)</th><td>
              <b>{client.name}</b>{isCompany && client.contact_person && <>، ويمثلها: {client.contact_person}</>}
              {client.cr_number && <>، سجل تجاري رقم <span dir="ltr">{client.cr_number}</span></>}
              {client.vat_number && <>، الرقم الضريبي <span dir="ltr">{client.vat_number}</span></>}
              <br />الجوال: <span dir="ltr">{client.phone}</span>{client.email && <> — البريد: <span dir="ltr">{client.email}</span></>}
              <br />العنوان: {address(client)}
            </td></tr>
          </tbody>
        </table>

        <h2>بيانات المشروع</h2>
        <table className="ct-parties">
          <tbody>
            <tr><th>نطاق الأعمال</th><td className="pre">{c.scope || "................"}</td></tr>
            <tr><th>موقع المشروع</th><td>{[c.site_location, c.city].filter(Boolean).join(" — ") || "................"}</td></tr>
            <tr><th>تاريخ البدء</th><td>{c.start_date ? gDate(c.start_date) : "من تاريخ تسليم الموقع"}</td></tr>
            <tr><th>مدة التنفيذ</th><td>{c.duration_days ? `${c.duration_days} يوماً` : "حسب الاتفاق"}</td></tr>
            <tr><th>قيمة العقد</th><td>{value}</td></tr>
            <tr><th>طريقة الدفع</th><td className="pre">{c.payment_terms || "حسب الاتفاق"}</td></tr>
          </tbody>
        </table>

        <h2>بنود العقد</h2>
        <div className="ct-terms">{c.terms}</div>

        <section className="ct-sign">
          <div>
            <div className="ct-sign-t">الطرف الأول (المقاول)</div>
            <div>{org.legal_name_ar}</div>
            <div>الاسم: ............................................</div>
            <div>التوقيع: ..........................................</div>
            <div>الختم:</div>
          </div>
          <div>
            <div className="ct-sign-t">الطرف الثاني (العميل)</div>
            <div>{client.name}</div>
            <div>الاسم: ............................................</div>
            <div>التوقيع: ..........................................</div>
            <div>التاريخ: ..........................................</div>
          </div>
        </section>
        <footer className="ct-foot"><span dir="ltr">{c.contract_no}</span> — {org.legal_name_ar}</footer>
      </article>
    </div>
  );
}
