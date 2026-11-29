import { Dialog, Button } from './ui'
import { FormFlagIcon } from './icons'

export default function ReportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Account reporting unavailable">
      <div className="py-2">
        <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)]">
          <FormFlagIcon size="lg" />
        </div>
        <p className="text-sm text-[var(--ds-text-secondary)]">
          Account reporting is not supported by the backend yet. No report has been submitted.
        </p>
        <div className="mt-5 flex justify-end">
          <Button variant="secondary" onClick={onClose}>Close</Button>
        </div>
      </div>
    </Dialog>
  )
}
