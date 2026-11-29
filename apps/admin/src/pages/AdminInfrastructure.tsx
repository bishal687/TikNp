import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Tabs } from '../components/ui'
import { BackIcon } from '../components/icons'

export default function AdminInfrastructure() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('Overview')
  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button onClick={() => navigate('/admin')} className="p-2 rounded-full hover:bg-[var(--ds-glass-strong)] transition" aria-label="Back">
                <BackIcon size="lg" />
              </button>
              <div>
                <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Infrastructure Monitoring</h1>
                <p className="text-sm text-[var(--ds-text-muted)]">Operational health and DevOps center (demo).</p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate('/admin')} className="text-xs px-3 py-1.5">Back to admin</Button>
          </div>
          <p className="text-xs text-[var(--ds-text-muted)]">All metrics are demonstration data. No real infrastructure is monitored.</p>
          <Tabs tabs={['Overview', 'Containers', 'Services', 'Resources', 'Logs', 'Jobs', 'Queues', 'API', 'Deployments', 'Alerts', 'Audit']} active={tab} onChange={setTab} />
          <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-6 text-center text-[var(--ds-text-muted)]">
            {tab} monitoring (demo)
          </div>
        </div>
      </div>
    </div>
  )
}
