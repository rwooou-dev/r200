import { getDict } from "@/lib/i18n";
import { requireAdmin } from "@/lib/staff";
import { CompanyForm } from "./CompanyForm";

export const metadata = { title: "بيانات الشركة" };

export default async function CompanyPage() {
  const { supabase, staff } = await requireAdmin();
  const { t } = await getDict();
  const { data: org } = await supabase.from("organizations").select("*").eq("id", staff.organization_id!).single();
  return (
    <>
      <div className="page-head"><div><h1>{t.company.title}</h1><div className="sub">{t.company.help}</div></div></div>
      <section className="card">
        <CompanyForm org={org ?? {}} l={{ ...t.company, ct_title: t.contract.companyTemplate, ct_help: t.contract.companyTemplateHelp, ...Object.fromEntries(Object.entries(t.client).map(([k, v]) => [`c_${k}`, v])) }} saveLabel={t.common.save} />
      </section>
    </>
  );
}
