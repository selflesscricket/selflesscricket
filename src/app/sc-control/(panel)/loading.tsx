/** Shown instantly while an admin page loads (admin pages are never indexed, so streaming is fine). */
export default function AdminLoading() {
  const bar = "animate-pulse rounded-2xl bg-surface";
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading">
      <div className={`${bar} h-9 w-48`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={`${bar} h-24`} />
        ))}
      </div>
      <div className={`${bar} h-64`} />
    </div>
  );
}
