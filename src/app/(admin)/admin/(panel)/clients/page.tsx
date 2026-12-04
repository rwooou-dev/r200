import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { requireStaff } from "@/lib/staff";
import { cleanSearch, fmtDate, PAGE_SIZE } from "@/lib/util";
import { Icon } from "@/components/Icon";

export const metadata = { title: "العملاء" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; type?: string; deleted?: string }> }) {
  const { supabase, staff } = await requireStaff();
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const q = cleanSearch(sp.q);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const type = sp.type === "company" || sp.type === "individual" ? sp.type : null;

  let query = supabase.from("clients")
    .select("id, client_no, type, name, phone, city, created_at, requests(count)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) {
    const digits = q.replace(/[^0-9]/g, "");
    const ors = [`name.ilike.*${q}*`, `client_no.ilike.*${q}*`, `email.ilike.*${q}*`, `city.ilike.*${q}*`];
    if (digits.length >= 3) ors.push(`phone.ilike.*${digits.replace(/^(966|00966)/, "0").replace(/^5/, "05")}*`);
    query = query.or(ors.join(","));
  }
  if (type) query = query.eq("type", type);
  const { data, count, error } = await query;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const qs = (p: number) => `?${new URLSearchParams({ ...(q ? { q } : {}), ...(type ? { type } : {}), page: String(p) })}`;

  return (
    <>
      <div className="page-head">
        <div><h1>{t.client.title}</h1><div className="sub">{count ?? 0}</div></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {staff.role === "admin" && (
            <a className="btn btn-line" href="/admin/export/clients" download><Icon name="download" />{t.common.exportCsv}</a>
          )}
          <Link href="/admin/clients/new" className="btn btn-gold"><Icon name="plus" />{t.client.new}</Link>
        </div>
      </div>
      {sp.deleted && <div className="alert alert-ok">{t.common.deleted}</div>}
      {error && <div className="alert alert-err">{t.errors.generic}</div>}

      <form className="toolbar" role="search">
        <div className="search"><Icon name="search" />
          <input type="search" name="q" defaultValue={q} placeholder={t.client.searchPh} aria-label={t.common.search} /></div>
        <select name="type" defaultValue={type ?? ""} aria-label={t.client.type} style={{ width: "auto", minWidth: 120 }}>
          <option value="">{t.common.all}</option>
          <option value="individual">{t.clientType.individual}</option>
          <option value="company">{t.clientType.company}</option>
        </select>
        <button className="btn btn-dark" type="submit">{t.common.search}</button>
      </form>

      <div className="table-card">
        {!data?.length ? <p className="empty">{t.common.noResults}</p> : (
          <table className="rt">
            <thead><tr><th>{t.client.name}</th><th>{t.client.no}</th><th>{t.client.phone}</th><th>{t.client.city}</th><th>{t.client.type}</th><th>{t.req.title}</th><th>{t.common.created}</th></tr></thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id}>
                  <td className="primary" data-l={t.client.name}><Link className="rowlink" href={`/admin/clients/${c.id}`}>{c.name}</Link></td>
                  <td data-l={t.client.no}><span className="ltr">{c.client_no}</span></td>
                  <td data-l={t.client.phone}><a className="ltr" href={`tel:${c.phone}`}>{c.phone}</a></td>
                  <td data-l={t.client.city}>{c.city ?? "—"}</td>
                  <td data-l={t.client.type}>{t.clientType[c.type as "individual" | "company"]}</td>
                  <td data-l={t.req.title}>{(c.requests as unknown as { count: number }[])?.[0]?.count ?? 0}</td>
                  <td data-l={t.common.created}>{fmtDate(c.created_at, lang, false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {pages > 1 && (
        <div className="pager">
          {page > 1 ? <Link className="btn btn-line btn-sm" href={qs(page - 1)}>{t.common.prev}</Link> : <span />}
          <span>{t.common.page} {page} / {pages}</span>
          {page < pages ? <Link className="btn btn-line btn-sm" href={qs(page + 1)}>{t.common.next}</Link> : <span />}
        </div>
      )}
    </>
  );
}
