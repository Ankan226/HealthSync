import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { Alert, Button, Field, PasswordInput } from "@/components/ui";
import AuthLayout from "./AuthLayout";


export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const email = params.get("email");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (password.length < 8) return setErr("New password must be at least 8 characters long.");
    if (password !== confirm) return setErr("Passwords do not match.");
    setBusy(true);
    try {
      await api.resetPassword({ email, token, newPassword: password });
      setDone(true);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <h2 className="mb-5 text-center text-lg font-semibold text-slate-900">Create a new password</h2>
      {!token || !email ? (
        <div className="space-y-4">
          <Alert tone="error">This password reset link is invalid.</Alert>
          <Link to="/forgot-password" className="block text-center text-sm font-semibold text-slate-800 underline">
            Request a new link
          </Link>
        </div>
      ) : done ? (
        <div className="space-y-4">
          <Alert tone="success">Password reset successfully. You can now sign in.</Alert>
          <Link to="/auth" className="block rounded-lg bg-blue-600 px-4 py-2.5 text-center text-sm font-semibold text-white">
            Go to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-center text-sm text-slate-500">
            Resetting password for <span className="font-medium text-slate-800">{email}</span>
          </p>
          {err && <Alert tone="error">{err}</Alert>}
          <Field label="New password" hint="At least 8 characters.">
            <PasswordInput autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label="Confirm new password">
            <PasswordInput autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          <Button type="submit" loading={busy} className="w-full">
            Reset password
          </Button>
          {err.includes("invalid or has expired") && (
            <Link to="/forgot-password" className="block text-center text-sm font-semibold text-slate-800 underline">
              Request a new link
            </Link>
          )}
        </form>
      )}
    </AuthLayout>
  );
}