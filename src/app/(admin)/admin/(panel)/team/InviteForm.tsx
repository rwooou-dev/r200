"use client";
import { useActionState, useRef } from "react";
import { inviteStaff, type FormState } from "../../actions";
import { SubmitButton } from "@/components/ConfirmSubmit";

export function InviteForm({ l, roles, addLabel }: { l: Record<string, string>; roles: Record<string, string>; addLabel: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (p: FormState, fd: FormData) => {
    const r = await inviteStaff(p, fd);
    if (r?.ok) ref.current?.reset();
    return r;
  }, undefined);
  return (
    <form action={action} ref={ref} className="stack" style={{ gap: 12 }}>
      {state?.error && <div className="alert alert-err" role="alert">{state.error}</div>}
      {state?.ok && <div className="alert alert-ok" role="status">{state.ok}</div>}
      <div className="field"><label htmlFor="inv-email">{l.email}</label>
        <input id="inv-email" name="email" type="email" required dir="ltr" maxLength={160} /></div>
      <div className="field"><label htmlFor="inv-name">{l.fullName}</label>
        <input id="inv-name" name="full_name" type="text" maxLength={120} /></div>
      <div className="field"><label htmlFor="inv-role">{l.role}</label>
        <select id="inv-role" name="role" defaultValue="staff">
          {Object.entries(roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></div>
      <div><SubmitButton label={addLabel} className="btn btn-dark" /></div>
    </form>
  );
}
