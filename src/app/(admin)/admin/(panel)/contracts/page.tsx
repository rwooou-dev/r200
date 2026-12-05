import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { requireStaff } from "@/lib/staff";
import { cleanSearch, fmtDate, oneOf, PAGE_SIZE } from "@/lib/util";
import { ContractBadge } from "@/components/Badges";
import { Icon } from "@/components/Icon";

export const metadata = { title: "العقود" };
const CT = ["draft", "issued", "signed", "cancelled"] as const;

export default async function ContractsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string; deleted?: string }> }) {
  const { supabase } = await requireStaff();
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const q = cleanSearch(sp.q);
  const status = oneOf(CT, sp.status);
  const page = Math.max(1, Number(sp.page) || 1);

  let query = supabase.from("contracts")
    .select("id, contract_no, title, status, contract_value, created_at, issued_at, request_id, requests(request_no), clients(name)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status) query = query.eq("status", status);
  if (q) query = query.or(`contract_no.ilike.*${q}*,title.ilike.*${q}*`);
  const { data, count, error } = await query;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const link = (extra: Record<string, string>) => `?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), ...extra })}`;

  return (
    <>
      <div className="page-head"><div><h1>{t.contract.title}</h1><div className="sub">{count ?? 0}</div></div></div>
      {sp.deleted && <div className="alert alert-ok">{t.common.deleted}</div>}
      {error && <div className="alert alert-err">{t.errors.generic}</div>}
      <nav className="pills" aria-label={t.contract.status}>
        <Link className="pill" href={`?${new URLSearchParams(q ? { q } : {})}`} aria-current={!status ? "true" : undefined}>{t.common.all}</Link>
        {CT.map((s) => (
          <Link key={s} className="pill" href={`?${new URLSearchParams({ ...(q ? { q } : {}), status: s })}`} aria-current={status === s ? "true" : undefined}>{t.contract.st[s]}</Link>
        ))}
      </nav>
      <form className="toolbar" role="search">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="search"><Icon name="search" />
          <input type="search" name="q" defaultValue={q} placeholder={t.contract.no} aria-label={t.common.search} /></div>
        <button className="btn btn-dark" type="submit">{t.common.search}</button>
      </form>
      <div className="table-card">
        {!data?.length ? <p className="empty">{q || status ? t.common.noResults : t.contract.empty}</p> : (
          <table className="rt">
            <thead><tr><th>{t.contract.no}</th><th>{t.contract.contractTitle}</th><th>{t.req.client}</th><th>{t.contract.forRequest}</th><th>{t.contract.status}</th><th>{t.contract.value}</th><th>{t.common.created}</th></tr></thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id}>
                  <td className="primary" data-l={t.contract.no}><Link className="rowlink ltr" href={`/admin/contracts/${c.id}`}>{c.contract_no}</Link></td>
                  <td data-l={t.contract.contractTitle}>{c.title}</td>
                  <td data-l={t.req.client}>{(c.clients as unknown as { name: string } | null)?.name}</td>
                  <td data-l={t.contract.forRequest}><Link className="ltr" href={`/admin/requests/${c.request_id}`}>{(c.requests as unknown as { request_no: string } | null)?.request_no}</Link></td>
                  <td data-l={t.contract.status}><ContractBadge s={c.status} t={t} /></td>
                  <td data-l={t.contract.value}>{c.contract_value != null ? Number(c.contract_value).toLocaleString("en-US") : "—"}</td>
                  <td data-l={t.common.created}>{fmtDate(c.created_at, lang)}</td>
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
