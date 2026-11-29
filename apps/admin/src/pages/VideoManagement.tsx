import { posts } from '../data/demo'
export default function VideoManagement() {
  return (
    <div className="p-4 md:p-6">
      <h1 className="tn-display font-bold tracking-tight mb-4 bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Video management (demo)</h1>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {posts.map(p => (
          <div key={p.id} className="relative aspect-[9/16] rounded-xl overflow-hidden">
            <img src={p.thumbnail} alt="" className="w-full h-full object-cover" />
            <button className="absolute top-2 right-2 text-xs px-2 py-1 rounded-full bg-[var(--ds-error)] text-[var(--ds-text-inverse)]">Delete (demo)</button>
          </div>
        ))}
      </div>
    </div>
  )
}
