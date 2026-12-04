import Link from "next/link";
import { notFound } from "next/navigation";
import { getDict } from "@/lib/i18n";
import { requireStaff } from "@/lib/staff";
import { fmtDate, isUuid, type Status } from "@/lib/util";
import { StatusBadge } from "@/components/Badges";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Icon } from "@/components/Icon";
import { ClientForm } from "../ClientForm";
import { deleteClient } from "../../../actions";

export const metadata = { title: "العميل" };

export default async function ClientPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; err?: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, staff } = await requireStaff();
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const [{ data: c }, { data: reqs }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("requests").select("id, request_no, service, city, status, created_at").eq("client_id", id).order("created_at", { ascending: false }),
  ]);
  if (!c) notFound();
  const errMsg = sp.err === "has_requests" ? t.client.hasRequests : sp.err ? t.errors.forbidden : null;

  return (
    <>
      <div className="crumbs"><Link href="/admin/clients">{t.client.title}</Link> / <span className="ltr">{c.client_no}</span></div>
      <div className="page-head">
        <div><h1>{c.name}</h1><div className="sub"><span className="ltr">{c.client_no}</span> · {t.clientType[c.type as "individual" | "company"]} · {t.common.created} {fmtDate(c.created_at, lang, false)}</div></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a className="btn btn-line" href={`tel:${c.phone}`}><Icon name="phone" /><span className="ltr">{c.phone}</span></a>
          <Link className="btn btn-gold" href={`/admin/requests/new?client=${c.id}`}><Icon name="plus" />{t.client.newRequest}</Link>
        </div>
      </div>
      {sp.saved && <div className="alert alert-ok">{t.common.saved}</div>}
      {errMsg && <div className="alert alert-err">{errMsg}</div>}

      <div className="grid-main">
        <section className="card">
          <h2>{t.common.edit}</h2>
          <ClientForm c={c} l={t.client} types={t.clientType} saveLabel={t.common.save} cancelHref="/admin/clients" cancelLabel={t.common.back} />
        </section>
        <div className="stack">
          <section className="card">
            <h2>{t.client.requests} <span className="tag">{reqs?.length ?? 0}</span></h2>
            {!reqs?.length ? <p className="muted">{t.common.noResults}</p> : (
              <ul className="files">
                {reqs.map((r) => (
                  <li key={r.id}>
                    <Link href={`/admin/requests/${r.id}`} className="nm ltr">{r.request_no}</Link>
                    <span className="muted">{t.service[r.service as keyof typeof t.service]}</span>
                    <StatusBadge s={r.status as Status} t={t} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {staff.role === "admin" && (
            <section className="card">
              <h2>{t.common.delete}</h2>
              {reqs?.length ? <p className="muted">{t.client.hasRequests}</p> : (
                <form action={deleteClient}>
                  <input type="hidden" name="id" value={c.id} />
                  <ConfirmSubmit label={`${t.common.delete} — ${c.name}`} confirm={t.common.confirmDelete} />
                </form>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
