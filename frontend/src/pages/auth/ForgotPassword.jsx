import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Alert, Button, Field, inputCls } from "@/components/ui";
import AuthLayout from "./AuthLayout";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [done, setDone] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErr({ message: "Please enter a valid email address." });
    setBusy(true);
    try {
      setDone(await api.forgotPassword(email.trim()));
    } catch (ex) {
      setErr({ message: ex.message, detail: ex.data?.detail });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <h2 className="mb-1 text-center text-lg font-semibold text-slate-900">Forgot your password?</h2>
      <p className="mb-5 text-center text-sm text-slate-500">Enter your email and we'll send you a link to reset it. The link expires in 10 minutes.</p>

      {done ? (
        <div className="space-y-4">
          <Alert tone="success">{done.devResetLink ? done.message : `If an account exists for ${email.trim()}, a password reset link has been sent. Check your inbox (and spam).`}</Alert>

          {done.devResetLink && (
            <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs font-semibold text-amber-900">DEMO MODE: email isn't configured on the server</p>
              <p className="text-xs text-amber-800">This link is only shown because the backend has DEV_SHOW_RESET_LINK=true. Real deployments email it instead.</p>
              <a href={done.devResetLink} className="block rounded-lg bg-amber-600 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-amber-700">Open reset link</a>
            </div>
          )}

          <Link to="/auth" className="block text-center text-sm font-semibold text-slate-800 underline">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {err && (
            <Alert tone="error">
              <p>{err.message}</p>
              {err.detail && <p className="mt-1 break-words font-mono text-[11px] opacity-80">{err.detail}</p>}
            </Alert>
          )}
          <Field label="Email">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@email.com" className={inputCls} />
          </Field>
          <Button type="submit" loading={busy} className="w-full">Send reset link</Button>
          <Link to="/auth" className="block text-center text-sm font-semibold text-slate-800 underline">Back to sign in</Link>
        </form>
      )}
    </AuthLayout>
  );
}