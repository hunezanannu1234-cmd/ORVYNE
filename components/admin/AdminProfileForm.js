"use client";

import { useState } from "react";
import { createClient } from "../../lib/supabase/client";

export default function AdminProfileForm({ email }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function changePassword(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    if (password.length < 8) return setError("Use a password with at least 8 characters.");
    if (password !== confirmation) return setError("The password confirmation does not match.");
    setPending(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setPending(false);
    if (updateError) {
      setError(updateError.message || "Password could not be changed. Please try again.");
      return;
    }
    setPassword("");
    setConfirmation("");
    setMessage("Password updated.");
  }

  return (
    <div className="space-y-6">
      <section className="border border-[#E7DED0] bg-white p-5 sm:p-7">
        <h2 className="text-lg font-semibold">Admin account</h2>
        <p className="mt-2 text-sm text-[#8B7658]">Signed in as</p>
        <p className="mt-1 break-all font-medium">{email || "Email unavailable"}</p>
      </section>
      <form onSubmit={changePassword} className="space-y-5 border border-[#E7DED0] bg-white p-5 sm:p-7">
        <div><h2 className="text-lg font-semibold">Change password</h2><p className="mt-1 text-sm text-[#8B7658]">Your password is updated through the existing Supabase Auth session.</p></div>
        {error && <p role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
        {message && <p role="status" className="border border-[#C5A46D] px-4 py-3 text-sm">{message}</p>}
        <label className="block text-sm font-medium">New password<input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D] sm:max-w-lg" /></label>
        <label className="block text-sm font-medium">Confirm new password<input type="password" autoComplete="new-password" required minLength={8} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D] sm:max-w-lg" /></label>
        <button type="submit" disabled={pending} className="bg-[#C5A46D] px-5 py-3 text-sm font-semibold hover:bg-[#B8955B] disabled:opacity-60">{pending ? "Updating…" : "Update password"}</button>
      </form>
    </div>
  );
}
