import Link from "next/link";
import { notFound } from "next/navigation";
import { getDict, type Dict } from "@/lib/i18n";
import { requireStaff } from "@/lib/staff";
import { supabaseEnv } from "@/lib/supabase/env";
import { fmtDate, isUuid, STATUSES, type Status } from "@/lib/util";
import { StatusBadge } from "@/components/Badges";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Icon } from "@/components/Icon";
import { createContract, deleteAttachment, deleteNote, deleteRequest, setRequestStatus } from "../../../actions";
import { emailConfigured } from "@/lib/notify";
import { ContractBadge } from "@/components/Badges";
import { EditRequestForm, NoteForm, Uploader } from "../forms";

export const metadata = { title: "تفاصيل الطلب" };

type Audit = { id: number; at: string; actor_name: string | null; action: string; entity: string; summary: string | null; changes: Record<string, { from: unknown; to: unknown }> | null };

function describe(a: Audit, t: Dict, arrow: string): string {
  const ent = t.activity.entities[a.entity] ?? a.entity;
  if (a.entity === "requests" && a.action === "update" && a.changes) {
    const parts: string[] = [];
    for (const [k, v] of Object.entries(a.changes)) {
      if (k === "status") parts.push(`${t.req.status}: ${t.status[v.from as Status] ?? v.from} ${arrow} ${t.status[v.to as Status] ?? v.to}`);
      else if (k === "service") parts.push(`${t.req.service}: ${t.service[v.to as keyof Dict["service"]] ?? v.to}`);
      else if (k === "assigned_to") parts.push(t.req.assigned);
      else if (k === "city") parts.push(`${t.req.city}: ${String(v.to ?? "")}`);
      else if (k === "description") parts.push(t.req.description);
      else if (k === "phone") parts.push(`${t.req.phone}: ${String(v.to ?? "")}`);
      else if (k === "preferred_date") parts.push(`${t.req.preferredDate}: ${String(v.to ?? "—")}`);
      else if (k === "site_location") parts.push(t.req.location);
    }
    return parts.join(" · ") || t.activity.update;
  }
  const act = a.action === "insert" ? t.activity.insert : a.action === "delete" ? t.activity.delete : t.activity.update;
  return `${act} ${ent}${a.entity !== "requests" && a.summary ? `: ${a.summary}` : ""}`;
}

export default async function RequestPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; status?: string; err?: string; mail?: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, staff } = await requireStaff();
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const env = supabaseEnv()!;

  const [{ data: r }, { data: notes }, { data: files }, { data: history }, { data: team }, { data: contracts }, { data: notifs }] = await Promise.all([
    supabase.from("requests").select("*, clients(id, name, client_no, phone, email, type)").eq("id", id).maybeSingle(),
    supabase.from("request_notes").select("id, body, created_at, created_by, author:profiles!request_notes_created_by_fkey(full_name, email)").eq("request_id", id).order("created_at", { ascending: false }),
    supabase.from("attachments").select("id, file_name, size_bytes, created_at, uploaded_by").eq("request_id", id).order("created_at", { ascending: false }),
    supabase.from("audit_log").select("id, at, actor_name, action, entity, summary, changes").eq("request_id", id).order("at", { ascending: false }).limit(60),
    supabase.from("profiles").select("id, full_name, email").eq("is_active", true).order("full_name"),
    supabase.from("contracts").select("id, contract_no, title, status, created_at").eq("request_id", id).order("created_at", { ascending: false }),
    supabase.from("notifications").select("id, channel, recipient, subject, status, error, created_at").eq("request_id", id).order("created_at", { ascending: false }).limit(20),
  ]);
  if (!r) notFound();
  const client = r.clients as { id: string; name: string; client_no: string; phone: string; email: string | null; type: string } | null;
  const isAdmin = staff.role === "admin";
  const wa = `https://wa.me/966${String(r.phone).replace(/^0/, "")}`;

  return (
    <>
      <div className="crumbs"><Link href="/admin/requests">{t.req.title}</Link> / <span className="ltr">{r.request_no}</span></div>
      <div className="page-head">
        <div>
          <h1><span className="ltr">{r.request_no}</span> <StatusBadge s={r.status as Status} t={t} /></h1>
          <div className="sub">{t.service[r.service as keyof typeof t.service]} · {r.city} · {t.source[r.source as keyof typeof t.source]} · {fmtDate(r.created_at, lang)}</div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a className="btn btn-line" href={`tel:${r.phone}`}><Icon name="phone" /><span className="ltr">{r.phone}</span></a>
          <a className="btn btn-line" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        </div>
      </div>
      {sp.saved && <div className="alert alert-ok">{t.common.saved}</div>}
      {sp.status && <div className="alert alert-ok">{t.req.statusChanged}</div>}
      {sp.mail === "sent" && <div className="alert alert-ok">{t.notify.email}: {t.notify.sent} ✓</div>}
      {sp.mail === "failed" && <div className="alert alert-err">{t.notify.email}: {t.notify.failed}</div>}
      {sp.err && <div className="alert alert-err">{t.errors.forbidden}</div>}

      <section className="card" style={{ marginBottom: 18 }}>
        <h2>{t.req.changeStatus}</h2>
        <div className="quick-status">
          {STATUSES.map((s) => (
            <form key={s} action={setRequestStatus}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="status" value={s} />
              <button type="submit" aria-pressed={r.status === s} disabled={r.status === s}>{t.status[s]}</button>
            </form>
          ))}
        </div>
      </section>

      <div className="grid-main">
        <div className="stack">
          <section className="card">
            <h2>{t.req.client}</h2>
            {client && (
              <dl className="dl">
                <dt>{t.client.name}</dt><dd><Link href={`/admin/clients/${client.id}`} style={{ color: "var(--brown)" }}>{client.name}</Link> <span className="muted ltr">{client.client_no}</span></dd>
                <dt>{t.client.phone}</dt><dd><span className="ltr">{client.phone}</span></dd>
                {client.email && (<><dt>{t.client.email}</dt><dd><span className="ltr">{client.email}</span></dd></>)}
                <dt>{t.client.type}</dt><dd>{t.clientType[client.type as "individual" | "company"]}</dd>
              </dl>
            )}
          </section>
          <section className="card">
            <h2>{t.common.details}</h2>
            <EditRequestForm r={r} l={t.req} services={t.service} staff={team ?? []} saveLabel={t.common.save} unassigned={t.req.unassigned} />
          </section>
          <section className="card">
            <h2>{t.req.notes} <span className="tag">{notes?.length ?? 0}</span></h2>
            <NoteForm requestId={r.id} l={t.req} addLabel={t.req.addNote} />
            <div className="stack" style={{ marginTop: 14, gap: 10 }}>
              {notes?.map((n) => {
                const author = n.author as unknown as { full_name: string; email: string } | null;
                return (
                  <div className="note" key={n.id}>
                    <p>{n.body}</p>
                    <div className="meta">
                      <span>{author?.full_name || author?.email} · {fmtDate(n.created_at, lang)}</span>
                      {(isAdmin || n.created_by === staff.id) && (
                        <form action={deleteNote}>
                          <input type="hidden" name="id" value={n.id} /><input type="hidden" name="request_id" value={r.id} />
                          <ConfirmSubmit label={t.common.delete} confirm={t.common.confirmDelete} className="btn btn-sm btn-line" />
                        </form>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <h2>{t.contract.title} <span className="tag">{contracts?.length ?? 0}</span></h2>
            {!!contracts?.length && (
              <ul className="files" style={{ marginBottom: 12 }}>
                {contracts.map((c) => (
                  <li key={c.id}>
                    <Icon name="file" className="" />
                    <Link className="nm" href={`/admin/contracts/${c.id}`} style={{ fontWeight: 700 }}><span className="ltr">{c.contract_no}</span></Link>
                    <ContractBadge s={c.status} t={t} />
                  </li>
                ))}
              </ul>
            )}
            <form action={createContract}>
              <input type="hidden" name="request_id" value={r.id} />
              <button type="submit" className="btn btn-gold"><Icon name="plus" />{t.contract.create}</button>
            </form>
            <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>{t.contract.createHelp}</p>
          </section>
          <section className="card">
            <h2>{t.notify.title}</h2>
            <a className="btn btn-line" href={`/admin/requests/${r.id}/whatsapp`} target="_blank" rel="noopener">{t.notify.whatsapp}</a>
            <p className="muted" style={{ fontSize: 13, margin: "8px 0 0" }}>{t.notify.whatsappHint}</p>
            <p className="muted" style={{ fontSize: 13, margin: "6px 0 0" }}>
              {!emailConfigured() ? t.notify.emailOff : client?.email ? t.notify.emailOn : t.notify.noEmail}
            </p>
            {notifs?.length ? (
              <ul className="timeline" style={{ marginTop: 12 }}>
                {notifs.map((n) => (
                  <li key={n.id}>
                    <div>{n.channel === "email" ? t.notify.email : t.notify.wa} · {n.subject ?? ""} · <b>{t.notify[n.status as "sent" | "failed" | "skipped" | "opened"]}</b></div>
                    <div className="when"><span className="ltr">{n.recipient ?? "—"}</span> · {fmtDate(n.created_at, lang)}</div>
                  </li>
                ))}
              </ul>
            ) : <p className="muted" style={{ fontSize: 13 }}>{t.notify.none}</p>}
          </section>
          <section className="card">
            <h2>{t.req.attachments} <span className="tag">{files?.length ?? 0}</span></h2>
            <Uploader orgId={staff.organization_id!} requestId={r.id} l={t.req} url={env.url} anonKey={env.key} />
            {!!files?.length && (
              <ul className="files" style={{ marginTop: 12 }}>
                {files.map((f) => (
                  <li key={f.id}>
                    <Icon name="file" className="" />
                    <span className="nm" title={f.file_name}>{f.file_name}</span>
                    <span className="muted" style={{ fontSize: 12 }}>{Math.max(1, Math.round((f.size_bytes ?? 0) / 1024))} KB</span>
                    <a className="btn btn-line btn-sm" href={`/admin/attachments/${f.id}`} target="_blank" rel="noopener">{t.req.download}</a>
                    {(isAdmin || f.uploaded_by === staff.id) && (
                      <form action={deleteAttachment}>
                        <input type="hidden" name="id" value={f.id} /><input type="hidden" name="request_id" value={r.id} />
                        <ConfirmSubmit label="×" confirm={t.common.confirmDelete} className="btn btn-sm btn-danger" />
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card">
            <h2>{t.req.history}</h2>
            <ul className="timeline">
              {history?.map((h) => (
                <li key={h.id}>
                  <div>{describe(h as Audit, t, lang === "en" ? "→" : "←")}</div>
                  <div className="when">{h.actor_name ?? "—"} · {fmtDate(h.at, lang)}</div>
                </li>
              ))}
            </ul>
          </section>
          {isAdmin && (
            <section className="card">
              <h2>{t.common.delete}</h2>
              <form action={deleteRequest}>
                <input type="hidden" name="id" value={r.id} />
                <ConfirmSubmit label={`${t.common.delete} ${r.request_no}`} confirm={t.common.confirmDelete} />
              </form>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
