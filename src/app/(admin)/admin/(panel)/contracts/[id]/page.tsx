import Link from "next/link";
import { notFound } from "next/navigation";
import { getDict } from "@/lib/i18n";
import { requireStaff } from "@/lib/staff";
import { fmtDate, isUuid } from "@/lib/util";
import { ContractBadge } from "@/components/Badges";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Icon } from "@/components/Icon";
import { deleteContract, setContractStatus } from "../../../actions";
import { ContractForm } from "../ContractForm";

export const metadata = { title: "العقد" };

function StatusBtn({ id, to, label, confirm, cls }: { id: string; to: string; label: string; confirm: string; cls: string }) {
  return (
    <form action={setContractStatus}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={to} />
      <ConfirmSubmit label={label} confirm={confirm} className={cls} />
    </form>
  );
}

export default async function ContractPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ new?: string; done?: string; err?: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, staff } = await requireStaff();
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const { data: c } = await supabase.from("contracts")
    .select("*, requests(id, request_no), clients(id, name, phone)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const req = c.requests as unknown as { id: string; request_no: string } | null;
  const client = c.clients as unknown as { id: string; name: string; phone: string } | null;
  const isAdmin = staff.role === "admin";
  const locked = c.status !== "draft";
  const l = t.contract as unknown as Record<string, string>;

  return (
    <>
      <div className="crumbs"><Link href="/admin/contracts">{t.contract.title}</Link> / <span className="ltr">{c.contract_no}</span></div>
      <div className="page-head">
        <div>
          <h1><span className="ltr">{c.contract_no}</span> <ContractBadge s={c.status} t={t} /></h1>
          <div className="sub">
            {client?.name} · {t.contract.forRequest}: {req && <Link href={`/admin/requests/${req.id}`} className="ltr" style={{ color: "var(--brown)" }}>{req.request_no}</Link>}
            {c.issued_at && <> · {t.contract.issuedAt}: {fmtDate(c.issued_at, lang, false)}</>}
            {c.signed_at && <> · {t.contract.signedAt}: {fmtDate(c.signed_at, lang, false)}</>}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a className="btn btn-dark" href={`/admin/contract-print/${c.id}`} target="_blank" rel="noopener"><Icon name="download" />{t.contract.print}</a>
          {c.status === "draft" && <StatusBtn id={c.id} to="issued" label={t.contract.issue} confirm={t.contract.issueConfirm} cls="btn btn-gold" />}
          {c.status === "issued" && <StatusBtn id={c.id} to="signed" label={t.contract.markSigned} confirm={t.contract.signedConfirm} cls="btn btn-gold" />}
        </div>
      </div>
      {sp.new && <div className="alert alert-info">{t.contract.draftNote}</div>}
      {sp.done === "issued" && <div className="alert alert-ok">{t.contract.issued}</div>}
      {sp.done === "signed" && <div className="alert alert-ok">{t.contract.signed}</div>}
      {sp.done === "cancelled" && <div className="alert alert-ok">{t.contract.cancelled}</div>}
      {sp.err && <div className="alert alert-err">{t.errors.forbidden}</div>}
      {locked && c.status !== "cancelled" && <div className="alert alert-info">{c.status === "issued" ? t.contract.signedHint : t.contract.locked}</div>}

      <section className="card" style={{ marginBottom: 18 }}>
        <ContractForm c={c} l={l} saveLabel={t.common.save} locked={locked} />
      </section>

      {(c.status === "draft" || isAdmin) && c.status !== "cancelled" && (
        <section className="card">
          <h2>{t.common.actions}</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <StatusBtn id={c.id} to="cancelled" label={t.contract.cancel} confirm={t.contract.cancelConfirm} cls="btn btn-line" />
            {isAdmin && c.status === "draft" && (
              <form action={deleteContract}>
                <input type="hidden" name="id" value={c.id} />
                <ConfirmSubmit label={t.common.delete} confirm={t.common.confirmDelete} />
              </form>
            )}
          </div>
        </section>
      )}
    </>
  );
}
