const block = "animate-pulse rounded-2xl bg-slate-200/70";

export function AttendanceSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading attendance">
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }, (_, i) => <div key={i} className={`${block} h-12`} />)}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => <div key={i} className={`${block} h-[86px]`} />)}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]">
        <div className={`${block} h-80`} />
        <div className={`${block} h-80`} />
      </div>
    </div>
  );
}
