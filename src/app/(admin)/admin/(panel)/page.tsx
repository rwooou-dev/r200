import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { requireStaff } from "@/lib/staff";
import { fmtDate, SERVICES, SOURCES, STATUSES } from "@/lib/util";
import { Icon } from "@/components/Icon";

export const metadata = { title: "الرئيسية" };

type Stats = {
  clients_total: number; requests_total: number; requests_new: number; requests_open: number; requests_month: number;
  by_status: Record<string, number>; by_service: Record<string, number>; by_source: Record<string, number>;
  by_city: { city: string; n: number }[];
};

function Bars({ rows }: { rows: { label: string; n: number; href?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="bars">
      {rows.map((r) => (
        <div className="bar" key={r.label}>
          <span>{r.href ? <Link href={r.href}>{r.label}</Link> : r.label}</span>
          <i><em style={{ width: `${(r.n / max) * 100}%` }} /></i>
          <b>{r.n}</b>
        </div>
      ))}
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { supabase } = await requireStaff();
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const [{ data: statsRaw, error }, { data: latest }] = await Promise.all([
    supabase.rpc("dashboard_stats"),
    supabase.from("requests")
      .select("id, request_no, service, city, status, created_at, source, clients(name)")
      .eq("status", "new").order("created_at", { ascending: false }).limit(8),
  ]);
  const s = (statsRaw ?? {}) as Partial<Stats>;
  const n = (v?: number) => v ?? 0;

  return (
    <>
      <div className="page-head">
        <div><h1>{t.dash.title}</h1></div>
        <Link href="/admin/requests/new" className="btn btn-gold"><Icon name="plus" />{t.req.new}</Link>
      </div>
      {sp.denied && <div className="alert alert-err">{t.errors.forbidden}</div>}
      {error && <div className="alert alert-err">{t.errors.generic}</div>}

      <div className="stats">
        <div className="stat"><b>{n(s.requests_new)}</b><span>{t.dash.newRequests}</span><Link href="/admin/requests?status=new" aria-label={t.dash.newRequests} /></div>
        <div className="stat"><b>{n(s.requests_open)}</b><span>{t.dash.openRequests}</span><Link href="/admin/requests?status=open" aria-label={t.dash.openRequests} /></div>
        <div className="stat"><b>{n(s.requests_month)}</b><span>{t.dash.monthRequests}</span></div>
        <div className="stat"><b>{n(s.clients_total)}</b><span>{t.dash.clients}</span><Link href="/admin/clients" aria-label={t.dash.clients} /></div>
      </div>

      <div className="grid-main">
        <section className="card">
          <h2>{t.dash.latest} <Link href="/admin/requests" className="btn btn-line btn-sm">{t.dash.viewAll}</Link></h2>
          {!latest?.length ? <p className="empty">{t.dash.empty}</p> : (
            <div className="table-card" style={{ boxShadow: "none" }}>
              <table className="rt">
                <thead><tr><th>{t.req.no}</th><th>{t.req.client}</th><th>{t.req.service}</th><th>{t.req.city}</th><th>{t.common.created}</th></tr></thead>
                <tbody>
                  {latest.map((r) => (
                    <tr key={r.id}>
                      <td className="primary" data-l={t.req.no}><Link className="rowlink ltr" href={`/admin/requests/${r.id}`}>{r.request_no}</Link>{" "}{r.source === "website" && <span className="tag">{t.source.website}</span>}</td>
                      <td data-l={t.req.client}>{(r.clients as unknown as { name: string } | null)?.name}</td>
                      <td data-l={t.req.service}>{t.service[r.service as keyof typeof t.service]}</td>
                      <td data-l={t.req.city}>{r.city}</td>
                      <td data-l={t.common.created}>{fmtDate(r.created_at, lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <div className="stack">
          <section className="card"><h2>{t.dash.byStatus}</h2>
            <Bars rows={STATUSES.map((k) => ({ label: t.status[k], n: n(s.by_status?.[k]), href: `/admin/requests?status=${k}` }))} />
          </section>
          <section className="card"><h2>{t.dash.byService}</h2>
            <Bars rows={SERVICES.map((k) => ({ label: t.service[k], n: n(s.by_service?.[k]), href: `/admin/requests?service=${k}` }))} />
          </section>
          <section className="card"><h2>{t.dash.byCity}</h2>
            {s.by_city?.length ? <Bars rows={s.by_city.map((c) => ({ label: c.city, n: c.n }))} /> : <p className="muted">{t.common.noResults}</p>}
          </section>
          <section className="card"><h2>{t.dash.bySource}</h2>
            <Bars rows={SOURCES.map((k) => ({ label: t.source[k], n: n(s.by_source?.[k]) })).filter((r) => r.n > 0)} />
          </section>
        </div>
      </div>
    </>
  );
}
