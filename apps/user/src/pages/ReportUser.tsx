import { useState } from 'react'
import { Button } from '../components/ui'
import ReportDialog from '../components/ReportDialog'
import { PageHero } from '../components/PageArt'
export default function ReportUser() {
  const [open, setOpen] = useState(false)
  return (
    <div className="p-4 md:p-3 md:p-4 lg:p-6 max-w-2xl mx-auto">
      <div className="surface-elevated p-3 md:p-4 lg:p-6 space-y-4">
        <PageHero variant="spark" compact eyebrow="Safety" title="Report user" subtitle="Report a user for violating community guidelines." />
        <Button onClick={() => setOpen(true)}>Open report dialog</Button>
        <ReportDialog open={open} onClose={() => setOpen(false)} />
      </div>
    </div>
  )
}

