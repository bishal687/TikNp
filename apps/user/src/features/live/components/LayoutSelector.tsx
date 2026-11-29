import { LayoutGrid, Maximize } from 'lucide-react'
import type { LiveLayout } from '../types/live.types'
import { Button, Dropdown } from '../../../components/ui'

const LAYOUTS: LiveLayout[] = ['2', '4', '6', '9', '16']

const layoutLabel = (l: LiveLayout) => `${l} grid`

export function LayoutSelector({
  currentLayout = '16',
  onChange,
}: {
  currentLayout?: LiveLayout
  onChange?: (layout: LiveLayout) => void
}) {
  const items = LAYOUTS.map((l) => ({
    label: `${layoutLabel(l)} participants`,
    onClick: () => onChange?.(l),
  }))

  return (
    <Dropdown
      trigger={({ open: isOpen, onClick }) => (
        <Button variant="outline" onClick={onClick} className="tn-body-sm px-3 py-2" aria-expanded={isOpen}>
          <LayoutGrid className="w-3.5 h-3.5 mr-2" />
          {layoutLabel(currentLayout)}
          <Maximize className="w-3.5 h-3.5 ml-1" />
        </Button>
      )}
      items={items}
    />
  )
}
