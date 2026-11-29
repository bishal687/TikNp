import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { DraftLibrary } from '../features/create/DraftLibrary'
import { DraftDetails } from '../features/create/DraftDetails'
import type { ServerDraft } from '../features/create/drafts-api'

export default function Drafts() {
  const navigate = useNavigate()
  const [selected, setSelected] = useState<ServerDraft | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  if (selected) {
    return (
      <div className="create-workflow-scope min-h-dvh bg-[var(--create-bg)] text-white">
        <DraftDetails
          draft={selected}
          onBack={() => {
            setSelected(null)
            setRefreshKey(key => key + 1)
          }}
        />
      </div>
    )
  }

  return (
    <div className="create-workflow-scope min-h-dvh bg-[var(--create-bg)] px-4 pb-24 pt-[calc(1rem+var(--ds-safe-top))] text-white sm:px-6">
      <div className="mx-auto max-w-5xl">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-4 grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-white/[0.06] text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--create-primary)]"
          aria-label="Go back"
        >
          <ArrowLeft size={20} />
        </button>
        <DraftLibrary onResume={setSelected} refreshKey={refreshKey} />
      </div>
    </div>
  )
}
