
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase/client";

export default function AdminLogin() {
  const supabase = createClient();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    router.replace("/admin");
    router.refresh();
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#F5F0E7] px-5">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-md bg-white p-8 shadow-lg"
      >
        <h1 className="text-3xl font-semibold text-[#292722] text-center">
          ORVYNE
        </h1>

        <p className="text-center text-[#8B7658] mt-2 mb-8">
          Admin Login
        </p>

        <label className="block text-sm mb-2 text-[#292722]">
          Email Address
        </label>

        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full border border-[#E7DED0] p-3 mb-5 outline-none"
          placeholder="Enter your email"
        />

        <label className="block text-sm mb-2 text-[#292722]">
          Password
        </label>

        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full border border-[#E7DED0] p-3 mb-5 outline-none"
          placeholder="Enter your password"
        />

        {error && (
          <p className="text-red-600 text-sm mb-4">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#C5A46D] text-[#292722] p-3 disabled:opacity-60"
        >
          {loading ? "Logging in..." : "Login"}
        </button>
      </form>
    </main>
  );
}
