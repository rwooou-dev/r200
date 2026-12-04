"use client";
import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addNote, createRequest, updateRequest } from "../../actions";
import { SubmitButton } from "@/components/ConfirmSubmit";
import { createClient } from "@/lib/supabase/browser";

type L = Record<string, string>;
type Opt = Record<string, string>;
const CITIES = ["الرياض", "المدينة المنورة", "جدة", "مكة المكرمة", "الدمام", "الخبر", "تبوك", "ينبع", "أبها", "القصيم"];

function Alerts({ s }: { s?: { error?: string; ok?: string } }) {
  return <>
    {s?.error && <div className="alert alert-err full" role="alert">{s.error}</div>}
    {s?.ok && <div className="alert alert-ok full" role="status">{s.ok}</div>}
  </>;
}

export function NewRequestForm({ l, services, sources, client, saveLabel }: {
  l: L; services: Opt; sources: Opt; saveLabel: string; client?: { id: string; name: string; phone: string; city: string | null } | null;
}) {
  const [state, action] = useActionState(createRequest, undefined);
  const val = (k: string, d = "") => state?.values?.[k] ?? d;
  return (
    <form action={action} className="form" key={state?.at ?? 0}>
      <Alerts s={state} />
      {client ? (
        <>
          <input type="hidden" name="client_id" value={client.id} />
          <div className="field"><label>{l.client}</label><input type="text" value={client.name} readOnly /></div>
          <div className="field"><label htmlFor="phone">{l.phone}</label>
            <input id="phone" name="phone" type="tel" dir="ltr" defaultValue={client.phone} maxLength={20} /></div>
        </>
      ) : (
        <>
          <div className="field"><label htmlFor="phone">{l.phone} *</label>
            <input id="phone" name="phone" type="tel" required dir="ltr" inputMode="tel" placeholder="05XXXXXXXX" maxLength={20} defaultValue={val("phone")} /></div>
          <div className="field"><label htmlFor="name">{l.clientName} *</label>
            <input id="name" name="name" type="text" maxLength={160} defaultValue={val("name")} /></div>
          <p className="full muted" style={{ fontSize: 13, marginTop: -6 }}>{l.existingClient}</p>
        </>
      )}
      <div className="field"><label htmlFor="service">{l.service} *</label>
        <select id="service" name="service" required defaultValue={val("service")}>
          <option value="" disabled>—</option>
          {Object.entries(services).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></div>
      <div className="field"><label htmlFor="city">{l.city} *</label>
        <input id="city" name="city" type="text" required minLength={2} maxLength={60} list="cities" defaultValue={val("city", client?.city ?? "")} /></div>
      <div className="field"><label htmlFor="source">{l.source}</label>
        <select id="source" name="source" defaultValue={val("source", "phone")}>
          {Object.entries(sources).filter(([k]) => k !== "website").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></div>
      <div className="field"><label htmlFor="preferred_date">{l.preferredDate}</label>
        <input id="preferred_date" name="preferred_date" type="date" dir="ltr" defaultValue={val("preferred_date")} /></div>
      <div className="field full"><label htmlFor="site_location">{l.location}</label>
        <input id="site_location" name="site_location" type="text" maxLength={300} defaultValue={val("site_location")} /></div>
      <div className="field full"><label htmlFor="description">{l.description}</label>
        <textarea id="description" name="description" maxLength={4000} defaultValue={val("description")} /></div>
      <div className="form-actions full"><SubmitButton label={saveLabel} /></div>
      <datalist id="cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
    </form>
  );
}

export function EditRequestForm({ r, l, services, staff, saveLabel, unassigned }: {
  r: { id: string; service: string; city: string; phone: string; description: string | null; site_location: string | null; preferred_date: string | null; assigned_to: string | null };
  l: L; services: Opt; staff: { id: string; full_name: string; email: string }[]; saveLabel: string; unassigned: string;
}) {
  const [state, action] = useActionState(updateRequest, undefined);
  // بعد الحفظ أو الخطأ نعرض آخر ما أُرسل بدل القيم القديمة (React يفرّغ النموذج بعد الإرسال)
  const v = (k: keyof typeof r) => state?.values?.[k as string] ?? (r[k] ?? "");
  return (
    <form action={action} className="form" key={state?.at ?? 0}>
      <Alerts s={state} />
      <input type="hidden" name="id" value={r.id} />
      <div className="field"><label htmlFor="service">{l.service}</label>
        <select id="service" name="service" defaultValue={v("service")}>
          {Object.entries(services).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></div>
      <div className="field"><label htmlFor="city">{l.city}</label>
        <input id="city" name="city" type="text" required minLength={2} maxLength={60} list="cities" defaultValue={v("city")} /></div>
      <div className="field"><label htmlFor="phone">{l.phone}</label>
        <input id="phone" name="phone" type="tel" dir="ltr" required maxLength={20} defaultValue={v("phone")} /></div>
      <div className="field"><label htmlFor="assigned_to">{l.assigned}</label>
        <select id="assigned_to" name="assigned_to" defaultValue={v("assigned_to")}>
          <option value="">{unassigned}</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name || s.email}</option>)}
        </select></div>
      <div className="field"><label htmlFor="preferred_date">{l.preferredDate}</label>
        <input id="preferred_date" name="preferred_date" type="date" dir="ltr" defaultValue={v("preferred_date")} /></div>
      <div className="field"><label htmlFor="site_location">{l.location}</label>
        <input id="site_location" name="site_location" type="text" maxLength={300} defaultValue={v("site_location")} /></div>
      <div className="field full"><label htmlFor="description">{l.description}</label>
        <textarea id="description" name="description" maxLength={4000} defaultValue={v("description")} /></div>
      <div className="form-actions full"><SubmitButton label={saveLabel} /></div>
      <datalist id="cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist>
    </form>
  );
}

export function NoteForm({ requestId, l, addLabel }: { requestId: string; l: L; addLabel: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(async (p: Parameters<typeof addNote>[0], fd: FormData) => {
    const res = await addNote(p, fd);
    if (res?.ok) ref.current?.reset();
    return res?.error ? res : undefined;
  }, undefined);
  return (
    <form action={action} ref={ref} className="stack" style={{ gap: 10 }} key={state?.at ?? 0}>
      {state?.error && <div className="alert alert-err" role="alert">{state.error}</div>}
      <input type="hidden" name="request_id" value={requestId} />
      <textarea name="body" required maxLength={4000} placeholder={l.notePh} aria-label={l.addNote} defaultValue={state?.values?.body ?? ""} />
      <div><SubmitButton label={addLabel} className="btn btn-dark btn-sm" /></div>
    </form>
  );
}

const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/msword", "application/vnd.ms-excel"];

/** رفع المرفق مباشرة إلى حاوية Supabase الخاصة بصلاحية الموظف، ثم تسجيله في القاعدة. */
export function Uploader({ orgId, requestId, l, url, anonKey }: { orgId: string; requestId: string; l: L; url: string; anonKey: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErr(null);
    if (file.size > 10 * 1024 * 1024) return setErr(l.fileTooBig);
    if (!ALLOWED.includes(file.type)) return setErr(l.fileType);
    setBusy(true);
    const supabase = createClient(url, anonKey);
    const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin";
    const path = `${orgId}/requests/${requestId}/${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from("attachments").upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) { setBusy(false); return setErr(up.error.message.includes("mime") ? l.fileType : up.error.message); }
    const ins = await supabase.from("attachments").insert({
      request_id: requestId, storage_path: path, file_name: file.name.slice(0, 200), mime_type: file.type, size_bytes: file.size,
    });
    if (ins.error) { await supabase.storage.from("attachments").remove([path]); setErr(ins.error.message); }
    setBusy(false);
    router.refresh();
  }
  return (
    <div>
      {err && <div className="alert alert-err" role="alert">{err}</div>}
      <label className="btn btn-line btn-sm" style={{ cursor: busy ? "wait" : "pointer" }}>
        {busy ? l.uploading : l.upload}
        <input type="file" className="sr" onChange={onChange} disabled={busy} accept={ALLOWED.join(",")} />
      </label>
      <p className="muted" style={{ fontSize: 12.5, marginTop: 6 }}>{l.uploadHint}</p>
    </div>
  );
}
