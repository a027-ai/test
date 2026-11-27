export function BriefingSkeleton() {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 animate-pulse">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <div className="h-4 w-56 bg-[#EAE6DC] rounded" />
          <div className="h-12 w-full bg-[#EAE6DC] rounded" />
          <div className="h-12 w-3/4 bg-[#EAE6DC] rounded" />
          <div className="h-6 w-full bg-[#EAE6DC] rounded" />
        </div>
        <div className="lg:col-span-5 h-64 bg-[#EAE6DC] rounded-xl" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map((idx) => (
          <div key={idx} className="h-44 bg-white border border-[#E4E0D8] rounded-xl p-5 space-y-4">
            <div className="h-4 w-24 bg-[#EAE6DC] rounded" />
            <div className="h-8 w-36 bg-[#EAE6DC] rounded" />
            <div className="h-12 w-full bg-[#F3F0EA] rounded" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 h-80 bg-white border border-[#E4E0D8] rounded-xl" />
        <div className="lg:col-span-5 h-80 bg-white border border-[#E4E0D8] rounded-xl" />
      </div>
    </div>
  );
}
