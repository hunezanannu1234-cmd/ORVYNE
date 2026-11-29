import { requireAdmin } from "../../../lib/supabase/admin";
import AdminProfileForm from "../../../components/admin/AdminProfileForm";

export default async function AdminProfilePage() {
  const user = await requireAdmin();
  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 border-b border-[#E7DED0] pb-6">
          <p className="text-sm text-[#8B7658]">Admin / Account</p>
          <h1 className="mt-2 text-3xl font-semibold">Admin profile</h1>
          <p className="mt-2 text-sm text-[#8B7658]">View your account email and update your password.</p>
        </header>
        <AdminProfileForm email={user.email || ""} />
      </div>
    </main>
  );
}
