export default function Loading() {
  return (
    <main role="status" aria-label="분석 불러오는 중">
      <div className="bg-header px-5 pb-8 pt-6">
        <p className="mb-4 text-xs text-gray-300">경기 기록을 불러오고 있어요…</p>
        <div className="grid grid-cols-2 gap-3 motion-safe:animate-pulse">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-20 rounded-xl bg-white/10" />)}
        </div>
      </div>
      <div className="mx-auto mt-5 h-80 max-w-lg rounded-2xl bg-surface motion-safe:animate-pulse" />
    </main>
  )
}
