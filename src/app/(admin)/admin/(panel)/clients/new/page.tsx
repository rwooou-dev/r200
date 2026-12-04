import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { requireStaff } from "@/lib/staff";
import { ClientForm } from "../ClientForm";

export const metadata = { title: "عميل جديد" };

export default async function NewClientPage() {
  await requireStaff();
  const { t } = await getDict();
  return (
    <>
      <div className="crumbs"><Link href="/admin/clients">{t.client.title}</Link> / {t.client.new}</div>
      <div className="page-head"><h1>{t.client.new}</h1></div>
      <section className="card">
        <ClientForm l={t.client} types={t.clientType} saveLabel={t.common.save} cancelHref="/admin/clients" cancelLabel={t.common.cancel} />
      </section>
    </>
  );
}
