"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

const navigation = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/reviews", label: "Customer reviews" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/settings", label: "Store settings" },
  { href: "/admin/content", label: "Website content" },
  { href: "/admin/profile", label: "Admin profile" },
];

function NavigationLinks({ pathname, onNavigate }) {
  return navigation.map(({ href, label }) => {
    const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={`block border-l-2 px-4 py-3 text-sm transition-colors ${
          active
            ? "border-[#C5A46D] bg-[#F5F0E7] font-semibold text-[#292722]"
            : "border-transparent text-[#655F52] hover:bg-[#F5F0E7] hover:text-[#292722]"
        }`}
      >
        {label}
      </Link>
    );
  });
}

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  if (pathname === "/admin/login") return children;

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setError("");
    const supabase = createClient();
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      setError("Could not sign out. Please try again.");
      setLoggingOut(false);
      return;
    }
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#F5F0E7] text-[#292722] lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-[#E7DED0] bg-white lg:flex lg:flex-col">
        <div className="border-b border-[#E7DED0] px-6 py-6">
          <Link href="/admin" className="inline-flex items-center" aria-label="ORVYNE admin overview">
            <img src="/img/ORVYNE%20logo.png.jpeg" alt="ORVYNE" className="h-12 w-auto object-contain" />
          </Link>
          <p className="mt-3 text-xs font-medium uppercase tracking-[0.16em] text-[#8B7658]">Store management</p>
        </div>
        <nav aria-label="Admin" className="flex-1 space-y-1 px-3 py-5">
          <NavigationLinks pathname={pathname} />
        </nav>
        <div className="border-t border-[#E7DED0] p-4">
          {error && <p role="alert" className="mb-3 text-xs text-red-800">{error}</p>}
          <button onClick={logout} disabled={loggingOut} className="w-full border border-[#E7DED0] px-4 py-2.5 text-left text-sm text-[#292722] hover:bg-[#F5F0E7] disabled:opacity-60">
            {loggingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="border-b border-[#E7DED0] bg-white px-4 py-4 lg:hidden">
          <div className="flex items-center justify-between gap-4">
            <Link href="/admin" aria-label="ORVYNE admin overview">
              <img src="/img/ORVYNE%20logo.png.jpeg" alt="ORVYNE" className="h-10 w-auto object-contain" />
            </Link>
            <button onClick={logout} disabled={loggingOut} className="border border-[#E7DED0] px-3 py-2 text-xs text-[#292722] disabled:opacity-60">
              {loggingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
          <nav aria-label="Admin" className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {navigation.map(({ href, label }) => {
              const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
              return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`shrink-0 border px-3 py-2 text-xs ${active ? "border-[#C5A46D] bg-[#F5F0E7] font-semibold" : "border-[#E7DED0]"}`}>{label}</Link>;
            })}
          </nav>
          {error && <p role="alert" className="mt-2 text-xs text-red-800">{error}</p>}
        </header>
        {children}
      </div>
    </div>
  );
}
