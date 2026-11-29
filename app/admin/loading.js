export default function AdminLoading() {
  return (
    <main className="min-h-[60vh] bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8" aria-busy="true" aria-label="Loading admin section">
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="h-3 w-36 bg-[#E7DED0]" />
        <div className="mt-4 h-9 w-64 max-w-full bg-[#E7DED0]" />
        <div className="mt-3 h-4 w-96 max-w-full bg-[#E7DED0]" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><div className="h-32 bg-white" /><div className="h-32 bg-white" /><div className="h-32 bg-white" /><div className="h-32 bg-white" /></div>
        <div className="mt-7 h-72 bg-white" />
      </div>
    </main>
  );
}
