import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { requireStaff } from "@/lib/staff";
import { cleanSearch, fmtDate, oneOf, PAGE_SIZE, SERVICES, SOURCES, STATUSES, type Status } from "@/lib/util";
import { StatusBadge } from "@/components/Badges";
import { Icon } from "@/components/Icon";

export const metadata = { title: "الطلبات" };

type SP = { q?: string; status?: string; service?: string; source?: string; page?: string; deleted?: string };

export default async function RequestsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { supabase, staff } = await requireStaff();
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const q = cleanSearch(sp.q);
  const status = sp.status === "open" ? "open" : oneOf(STATUSES, sp.status);
  const service = oneOf(SERVICES, sp.service);
  const source = oneOf(SOURCES, sp.source);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  let query = supabase.from("requests")
    .select("id, request_no, service, city, phone, status, source, created_at, preferred_date, clients(name), assignee:profiles!requests_assigned_to_fkey(full_name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status === "open") query = query.not("status", "in", "(contracted,lost)");
  else if (status) query = query.eq("status", status);
  if (service) query = query.eq("service", service);
  if (source) query = query.eq("source", source);
  if (q) {
    const digits = q.replace(/[^0-9]/g, "");
    const ors = [`request_no.ilike.*${q}*`, `city.ilike.*${q}*`];
    if (digits.length >= 3) ors.push(`phone.ilike.*${digits.replace(/^(966|00966)/, "0").replace(/^5/, "05")}*`);
    query = query.or(ors.join(","));
  }
  const [{ data, count, error }, { data: counts }] = await Promise.all([
    query,
    supabase.rpc("dashboard_stats"),
  ]);
  const byStatus = ((counts as { by_status?: Record<string, number> } | null)?.by_status) ?? {};
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const base = { ...(q ? { q } : {}), ...(service ? { service } : {}), ...(source ? { source } : {}) };
  const link = (extra: Record<string, string>) => `?${new URLSearchParams({ ...base, ...(status ? { status } : {}), ...extra })}`;
  const statusLink = (s?: string) => `?${new URLSearchParams({ ...base, ...(s ? { status: s } : {}) })}`;

  return (
    <>
      <div className="page-head">
        <div><h1>{t.req.title}</h1><div className="sub">{count ?? 0}</div></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {staff.role === "admin" && (
            <a className="btn btn-line" href="/admin/export/requests" download><Icon name="download" />{t.common.exportCsv}</a>
          )}
          <Link href="/admin/requests/new" className="btn btn-gold"><Icon name="plus" />{t.req.new}</Link>
        </div>
      </div>
      {sp.deleted && <div className="alert alert-ok">{t.common.deleted}</div>}
      {error && <div className="alert alert-err">{t.errors.generic}</div>}

      <nav className="pills" aria-label={t.req.status}>
        <Link className="pill" href={statusLink()} aria-current={!status ? "true" : undefined}>{t.common.all}</Link>
        {STATUSES.map((s) => (
          <Link key={s} className="pill" href={statusLink(s)} aria-current={status === s ? "true" : undefined}>
            {t.status[s]}<small>{byStatus[s] ?? 0}</small>
          </Link>
        ))}
      </nav>

      <form className="toolbar" role="search">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="search"><Icon name="search" />
          <input type="search" name="q" defaultValue={q} placeholder={t.req.searchPh} aria-label={t.common.search} /></div>
        <select name="service" defaultValue={service ?? ""} aria-label={t.req.service} style={{ width: "auto", minWidth: 140 }}>
          <option value="">{t.req.service}: {t.common.all}</option>
          {SERVICES.map((s) => <option key={s} value={s}>{t.service[s]}</option>)}
        </select>
        <select name="source" defaultValue={source ?? ""} aria-label={t.req.source} style={{ width: "auto", minWidth: 130 }}>
          <option value="">{t.req.source}: {t.common.all}</option>
          {SOURCES.map((s) => <option key={s} value={s}>{t.source[s]}</option>)}
        </select>
        <button className="btn btn-dark" type="submit">{t.req.filters}</button>
      </form>

      <div className="table-card">
        {!data?.length ? <p className="empty">{t.common.noResults}</p> : (
          <table className="rt">
            <thead><tr><th>{t.req.no}</th><th>{t.req.client}</th><th>{t.req.service}</th><th>{t.req.city}</th><th>{t.req.status}</th><th>{t.req.source}</th><th>{t.req.assigned}</th><th>{t.common.created}</th></tr></thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id}>
                  <td className="primary" data-l={t.req.no}><Link className="rowlink ltr" href={`/admin/requests/${r.id}`}>{r.request_no}</Link></td>
                  <td data-l={t.req.client}>{(r.clients as unknown as { name: string } | null)?.name}</td>
                  <td data-l={t.req.service}>{t.service[r.service as keyof typeof t.service]}</td>
                  <td data-l={t.req.city}>{r.city}</td>
                  <td data-l={t.req.status}><StatusBadge s={r.status as Status} t={t} /></td>
                  <td data-l={t.req.source}>{t.source[r.source as keyof typeof t.source]}</td>
                  <td data-l={t.req.assigned}>{(r.assignee as unknown as { full_name: string } | null)?.full_name || <span className="muted">{t.req.unassigned}</span>}</td>
                  <td data-l={t.common.created}>{fmtDate(r.created_at, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {pages > 1 && (
        <div className="pager">
          {page > 1 ? <Link className="btn btn-line btn-sm" href={link({ page: String(page - 1) })}>{t.common.prev}</Link> : <span />}
          <span>{t.common.page} {page} / {pages}</span>
          {page < pages ? <Link className="btn btn-line btn-sm" href={link({ page: String(page + 1) })}>{t.common.next}</Link> : <span />}
        </div>
      )}
    </>
  );
}
