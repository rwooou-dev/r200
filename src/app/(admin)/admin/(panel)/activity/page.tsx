import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { requireAdmin } from "@/lib/staff";
import { fmtDate, PAGE_SIZE } from "@/lib/util";

export const metadata = { title: "سجل العمليات" };

const ENTITIES = ["clients", "requests", "request_notes", "attachments", "profiles", "staff_invitations", "organizations"];

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ page?: string; entity?: string }> }) {
  const { supabase } = await requireAdmin();
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const entity = ENTITIES.includes(sp.entity ?? "") ? sp.entity! : null;
  const size = PAGE_SIZE * 2;
  let q = supabase.from("audit_log").select("id, at, actor_name, action, entity, entity_id, request_id, summary, changes", { count: "exact" })
    .order("at", { ascending: false }).range((page - 1) * size, page * size - 1);
  if (entity) q = q.eq("entity", entity);
  const { data, count } = await q;
  const pages = Math.max(1, Math.ceil((count ?? 0) / size));
  const qs = (p: number) => `?${new URLSearchParams({ ...(entity ? { entity } : {}), page: String(p) })}`;
  const act = (a: string) => (a === "insert" ? t.activity.insert : a === "delete" ? t.activity.delete : t.activity.update);

  return (
    <>
      <div className="page-head"><div><h1>{t.activity.title}</h1><div className="sub">{count ?? 0}</div></div></div>
      <nav className="pills">
        <Link className="pill" href="?" aria-current={!entity ? "true" : undefined}>{t.common.all}</Link>
        {ENTITIES.map((e) => <Link key={e} className="pill" href={`?entity=${e}`} aria-current={entity === e ? "true" : undefined}>{t.activity.entities[e]}</Link>)}
      </nav>
      <div className="table-card">
        {!data?.length ? <p className="empty">{t.common.noResults}</p> : (
          <table className="rt">
            <thead><tr><th>{t.activity.when}</th><th>{t.activity.who}</th><th>{t.activity.action}</th><th>{t.activity.entity}</th><th>{t.common.details}</th></tr></thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.id}>
                  <td className="primary" data-l={t.activity.when}>{fmtDate(a.at, lang)}</td>
                  <td data-l={t.activity.who}>{a.actor_name ?? "—"}</td>
                  <td data-l={t.activity.action}><span className={`badge ${a.action === "delete" ? "st-lost" : a.action === "insert" ? "st-contracted" : "st-contacted"}`}>{act(a.action)}</span></td>
                  <td data-l={t.activity.entity}>{t.activity.entities[a.entity] ?? a.entity}</td>
                  <td data-l={t.common.details} style={{ maxWidth: 360 }}>
                    {a.request_id && a.action !== "delete" ? <Link href={`/admin/requests/${a.request_id}`} style={{ color: "var(--brown)", fontWeight: 700 }}>{a.summary}</Link>
                      : a.entity === "clients" && a.action !== "delete" ? <Link href={`/admin/clients/${a.entity_id}`} style={{ color: "var(--brown)", fontWeight: 700 }}>{a.summary}</Link>
                      : <span>{a.summary}</span>}
                    {a.action === "update" && a.changes && <div className="muted" style={{ fontSize: 12 }}>{Object.keys(a.changes).join(", ")}</div>}
                  </td>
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
