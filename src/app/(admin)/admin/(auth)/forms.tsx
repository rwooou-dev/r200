"use client";
import { useActionState } from "react";
import { signIn, signUp, requestReset, updatePassword, type FormState } from "../actions";
import { SubmitButton } from "@/components/ConfirmSubmit";

type L = Record<string, string>;

function Msg({ state }: { state: FormState }) {
  if (state?.error) return <div className="alert alert-err" role="alert">{state.error}</div>;
  if (state?.ok) return <div className="alert alert-ok" role="status">{state.ok}</div>;
  return null;
}

export function LoginForm({ l, next }: { l: L; next?: string }) {
  const [state, action] = useActionState(signIn, undefined);
  return (
    <form action={action}>
      <Msg state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <div className="field"><label htmlFor="email">{l.email}</label>
        <input id="email" name="email" type="email" autoComplete="username" required dir="ltr" inputMode="email" /></div>
      <div className="field"><label htmlFor="password">{l.password}</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required dir="ltr" /></div>
      <SubmitButton label={l.login} className="btn btn-gold" />
    </form>
  );
}

export function SignupForm({ l }: { l: L }) {
  const [state, action] = useActionState(signUp, undefined);
  if (state?.ok) return <Msg state={state} />;
  return (
    <form action={action}>
      <Msg state={state} />
      <div className="field"><label htmlFor="full_name">{l.fullName}</label>
        <input id="full_name" name="full_name" type="text" autoComplete="name" required maxLength={120} /></div>
      <div className="field"><label htmlFor="email">{l.email}</label>
        <input id="email" name="email" type="email" autoComplete="email" required dir="ltr" inputMode="email" /></div>
      <div className="field"><label htmlFor="password">{l.password} <small>({l.weak})</small></label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} dir="ltr" /></div>
      <SubmitButton label={l.signup} className="btn btn-gold" />
    </form>
  );
}

export function ForgotForm({ l }: { l: L }) {
  const [state, action] = useActionState(requestReset, undefined);
  if (state?.ok) return <Msg state={state} />;
  return (
    <form action={action}>
      <div className="field"><label htmlFor="email">{l.email}</label>
        <input id="email" name="email" type="email" autoComplete="email" required dir="ltr" inputMode="email" /></div>
      <SubmitButton label={l.sendReset} className="btn btn-gold" />
    </form>
  );
}

export function ResetForm({ l }: { l: L }) {
  const [state, action] = useActionState(updatePassword, undefined);
  return (
    <form action={action}>
      <Msg state={state} />
      {!state?.ok && (<>
        <div className="field"><label htmlFor="password">{l.newPassword} <small>({l.weak})</small></label>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} dir="ltr" /></div>
        <SubmitButton label={l.setPassword} className="btn btn-gold" />
      </>)}
      {state?.ok && <a className="btn btn-dark" href="/admin">→ {l.login}</a>}
    </form>
  );
}
