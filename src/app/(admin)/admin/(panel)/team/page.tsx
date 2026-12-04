import { getDict } from "@/lib/i18n";
import { requireAdmin } from "@/lib/staff";
import { fmtDate } from "@/lib/util";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { revokeInvite, updateStaff } from "../../actions";
import { InviteForm } from "./InviteForm";

export const metadata = { title: "الموظفون" };

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ err?: string; saved?: string }> }) {
  const { supabase, staff: me } = await requireAdmin();
  const { t, lang } = await getDict();
  const sp = await searchParams;
  const [{ data: staff }, { data: invites }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, role, is_active, created_at").order("created_at"),
    supabase.from("staff_invitations").select("id, email, full_name, role, created_at").is("accepted_at", null).order("created_at", { ascending: false }),
  ]);
  const err = sp.err === "last_admin" ? t.team.lastAdmin : sp.err === "self" ? t.team.self : sp.err ? t.errors.generic : null;

  const Op = ({ id, op, label, danger }: { id: string; op: string; label: string; danger?: boolean }) => (
    <form action={updateStaff} className="inline-form">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={op} />
      {danger ? <ConfirmSubmit label={label} confirm={`${label}?`} /> : <button className="btn btn-line btn-sm" type="submit">{label}</button>}
    </form>
  );

  return (
    <>
      <div className="page-head"><h1>{t.team.title}</h1></div>
      {err && <div className="alert alert-err">{err}</div>}
      {sp.saved && <div className="alert alert-ok">{t.common.saved}</div>}
      <div className="grid-main">
        <div className="table-card">
          <table className="rt">
            <thead><tr><th>{t.team.name}</th><th>{t.team.email}</th><th>{t.team.role}</th><th>{t.team.active}</th><th>{t.common.actions}</th></tr></thead>
            <tbody>
              {staff?.map((s) => (
                <tr key={s.id}>
                  <td className="primary" data-l={t.team.name}><b>{s.full_name || "—"}</b> {s.id === me.id && <span className="tag">{t.team.you}</span>}</td>
                  <td data-l={t.team.email}><span className="ltr">{s.email}</span></td>
                  <td data-l={t.team.role}>{t.role[s.role as "admin" | "staff"]}</td>
                  <td data-l={t.team.active}>{s.is_active ? <span className="badge st-contracted">{t.common.yes}</span> : <span className="badge st-lost">{t.common.no}</span>}</td>
                  <td data-l={t.common.actions}>
                    {s.id !== me.id && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {s.role === "staff" ? <Op id={s.id} op="admin" label={t.team.makeAdmin} /> : <Op id={s.id} op="staff" label={t.team.makeStaff} />}
                        {s.is_active ? <Op id={s.id} op="deactivate" label={t.team.deactivate} danger /> : <Op id={s.id} op="activate" label={t.team.activate} />}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="stack">
          <section className="card">
            <h2>{t.team.invite}</h2>
            <p className="muted" style={{ fontSize: 13.5, marginBottom: 12 }}>{t.team.inviteHelp}</p>
            <InviteForm l={{ ...t.team, fullName: t.auth.fullName }} roles={t.role} addLabel={t.team.invite} />
          </section>
          {!!invites?.length && (
            <section className="card">
              <h2>{t.team.invites}</h2>
              <ul className="files">
                {invites.map((i) => (
                  <li key={i.id}>
                    <span className="nm ltr" title={i.email}>{i.email}</span>
                    <span className="tag">{t.role[i.role as "admin" | "staff"]}</span>
                    <span className="muted" style={{ fontSize: 12 }}>{fmtDate(i.created_at, lang, false)}</span>
                    <form action={revokeInvite}><input type="hidden" name="id" value={i.id} />
                      <ConfirmSubmit label={t.team.revoke} confirm={`${t.team.revoke}?`} /></form>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
