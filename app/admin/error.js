"use client";

export default function AdminError({ reset }) {
  return (
    <main className="min-h-[60vh] bg-[#F5F0E7] px-4 py-12 text-[#292722] sm:px-8">
      <section role="alert" className="mx-auto max-w-xl border border-[#E7DED0] bg-white p-6 sm:p-8">
        <p className="text-sm font-medium text-[#8B7658]">ORVYNE Store management</p>
        <h1 className="mt-2 text-2xl font-semibold">This section could not be loaded</h1>
        <p className="mt-2 text-sm text-[#655F52]">Please retry. If the problem continues, review the Supabase connection and admin access.</p>
        <button onClick={() => reset()} className="mt-5 bg-[#C5A46D] px-5 py-3 text-sm font-semibold hover:bg-[#B8955B]">Try again</button>
      </section>
    </main>
  );
}
