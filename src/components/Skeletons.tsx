export function PodiumSkeleton() {
  return (
    <div className="grid grid-cols-3 gap-3 md:gap-6 items-end pt-4">
      <div className="space-y-2.5">
        <div className="aspect-[3/4] rounded-xl skeleton-box" />
        <div className="h-3.5 w-4/5 rounded skeleton-box" />
        <div className="h-3 w-1/2 rounded skeleton-box" />
      </div>
      <div className="space-y-2.5 -mt-4">
        <div className="aspect-[3/4] rounded-xl skeleton-box" />
        <div className="h-4 w-5/6 rounded skeleton-box" />
        <div className="h-3 w-3/5 rounded skeleton-box" />
      </div>
      <div className="space-y-2.5">
        <div className="aspect-[3/4] rounded-xl skeleton-box" />
        <div className="h-3.5 w-4/5 rounded skeleton-box" />
        <div className="h-3 w-1/2 rounded skeleton-box" />
      </div>
    </div>
  );
}

export function NovelGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-2.5">
          <div className="aspect-[3/4] rounded-xl skeleton-box" />
          <div className="h-4 w-5/6 rounded skeleton-box" />
          <div className="h-3 w-2/3 rounded skeleton-box" />
        </div>
      ))}
    </div>
  );
}

export function ReaderSkeleton() {
  return (
    <div className="max-w-[68ch] mx-auto space-y-5 py-10 px-5">
      <div className="h-8 w-2/3 rounded skeleton-box" />
      <div className="h-4 w-1/3 rounded skeleton-box mb-8" />
      {Array.from({ length: 10 }).map((_, i) => (
        <div
          key={i}
          className={`h-4 rounded skeleton-box ${i % 3 === 2 ? 'w-4/5' : 'w-full'}`}
        />
      ))}
    </div>
  );
}
