import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { requireStaff } from "@/lib/staff";
import { isUuid } from "@/lib/util";
import { NewRequestForm } from "../forms";

export const metadata = { title: "طلب جديد" };

export default async function NewRequestPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const { supabase } = await requireStaff();
  const { t } = await getDict();
  const sp = await searchParams;
  const { data: client } = isUuid(sp.client)
    ? await supabase.from("clients").select("id, name, phone, city").eq("id", sp.client).maybeSingle()
    : { data: null };
  return (
    <>
      <div className="crumbs"><Link href="/admin/requests">{t.req.title}</Link> / {t.req.new}</div>
      <div className="page-head"><h1>{t.req.new}</h1></div>
      <section className="card">
        <NewRequestForm l={t.req} services={t.service} sources={t.source} client={client} saveLabel={t.common.save} />
      </section>
    </>
  );
}
