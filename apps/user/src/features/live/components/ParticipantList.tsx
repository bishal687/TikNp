import { useCallback, useState } from 'react'
import { Users, UserPlus, AlertTriangle } from 'lucide-react'
import type { LiveLayout } from '../types/live.types'
import { Button, Card, Alert, Dialog } from '../../../components/ui'
import { GuestPicker } from './AddGuestSheet'
import { ParticipantTile } from './ParticipantTile'
import { LayoutSelector } from './LayoutSelector'
import { useLiveParticipant } from '../contexts/LiveParticipantContext'
import { liveApi } from '../api/liveApi'
import {
  createRemoveParticipantHandler,
  createUpdateMediaStateHandler,
  createUpdateParticipantRoleHandler,
  canInvite,
  canManage,
  isHost,
  canToggleMedia,
  participantPublicId,
} from '../utils/liveParticipantActions'

const GRID_COLS: Record<LiveLayout, string> = {
  '2': 'grid-cols-2',
  '4': 'grid-cols-2',
  '6': 'grid-cols-3',
  '9': 'grid-cols-3',
  '16': 'grid-cols-4',
}

export function ParticipantList({
  sessionId,
  currentUserId,
  layout = '16',
  onLayoutChange,
  getParticipantWhepUrl,
  participantIceServers,
}: {
  sessionId: string
  currentUserId: string
  layout?: LiveLayout
  onLayoutChange?: (layout: LiveLayout) => void
  getParticipantWhepUrl?: (participantPublicId: string) => string | null
  participantIceServers?: any[]
}) {
  const { participants, capacity } = useLiveParticipant()
  const [removeError, setRemoveError] = useState<{ participantId: string; message: string } | null>(null)
  const [toggleError, setToggleError] = useState<{ participantId: string; message: string } | null>(null)
  const [roleError, setRoleError] = useState<{ participantId: string; message: string } | null>(null)

  const isHostViewer = isHost(participants, currentUserId)
  const canManageUser = canManage(participants, currentUserId)
  const canInviteUser = canInvite(participants, currentUserId)

  const handleRemove = useCallback(createRemoveParticipantHandler({
    sessionId,
    removeParticipant: liveApi.removeParticipant,
    onError: (participantId, err) => {
      const message = (err as { message?: string })?.message ?? String(err ?? 'Failed to remove participant')
      setRemoveError({ participantId, message })
    },
  }), [sessionId])

  const handleToggleMedia = useCallback(createUpdateMediaStateHandler({
    sessionId,
    updateParticipant: liveApi.updateParticipant,
    onError: (participantId, err) => {
      const message = (err as { message?: string })?.message ?? String(err ?? 'Failed to update media state')
      setToggleError({ participantId, message })
    },
  }), [sessionId])

  const handleChangeRole = useCallback(createUpdateParticipantRoleHandler({
    sessionId,
    updateParticipant: liveApi.updateParticipant,
    onError: (participantId, err) => {
      const message = (err as { message?: string })?.message ?? String(err ?? 'Failed to change role')
      setRoleError({ participantId, message })
    },
  }), [sessionId])

  // ---- Invite dialog state (self-contained; no prop drilling) ----
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null)

  const cols = GRID_COLS[layout] || GRID_COLS['16']
  const atCapacity = participants.length >= capacity

  return (
    <Card className="p-4 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[var(--ds-accent)]" />
          <div>
            <h3 className="tn-body font-semibold text-[var(--ds-text-primary)]">Participants</h3>
            <p className="tn-body-sm text-[var(--ds-text-muted)]">
              {participants.length} / {capacity} video participants
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LayoutSelector currentLayout={layout} onChange={onLayoutChange} />
          {canInviteUser && (
            <Button variant="outline" className="px-3 py-2" disabled={atCapacity} onClick={() => setInviteOpen(true)}>
              <span><UserPlus className="w-3.5 h-3.5 mr-1.5" /> Add creator</span>
            </Button>
          )}
        </div>
      </div>

      {removeError && (
        <Alert tone="error">
          <AlertTriangle className="w-4 h-4" />
          <span>Unable to remove participant: {removeError.message}</span>
        </Alert>
      )}
      {toggleError && (
        <Alert tone="error">
          <AlertTriangle className="w-4 h-4" />
          <span>Unable to update media state: {toggleError.message}</span>
        </Alert>
      )}
      {roleError && (
        <Alert tone="error">
          <AlertTriangle className="w-4 h-4" />
          <span>Unable to change role: {roleError.message}</span>
        </Alert>
      )}
      {inviteError && (
        <Alert tone="error">
          <AlertTriangle className="w-4 h-4" />
          <span>Unable to invite participant: {inviteError}</span>
        </Alert>
      )}
      {inviteSuccess && (
        <Alert tone="success">
          <span>Invited {inviteSuccess}. They will appear once they join.</span>
        </Alert>
      )}

      {atCapacity && (
        <Alert tone="warning">
          <AlertTriangle className="w-4 h-4" /> Room is at capacity ({capacity} video participants). Additional guests cannot join.
        </Alert>
      )}

      <div className={`grid ${cols} gap-3`}>
        {participants.length === 0 && (
          <div className="col-span-full h-32 flex items-center justify-center rounded-[var(--ds-radius-lg)] border border-[var(--ds-border)] bg-[var(--ds-bg-muted)] text-[var(--ds-text-muted)] tn-body-sm">
            No participants yet
          </div>
        )}
        {participants.map((p) => (
          <ParticipantTile
            key={p.publicId}
            participant={p}
            sessionId={sessionId}
            currentUserId={currentUserId}
            isHostViewer={isHostViewer}
            canManage={canManageUser}
            onToggleMedia={canToggleMedia(participants, currentUserId, participantPublicId(p))
              ? handleToggleMedia
              : undefined}
            onRemove={canManageUser && p.role !== 'host' ? handleRemove : undefined}
            onChangeRole={canManageUser && p.role !== 'host' ? handleChangeRole : undefined}
            loading={false}
            whepUrl={getParticipantWhepUrl?.(p.publicId) ?? null}
            iceServers={participantIceServers}
          />
        ))}
      </div>

      <Dialog open={inviteOpen} onClose={() => { setInviteOpen(false); setInviteError(null); setInviteSuccess(null) }} title="Add creator to stage">
        <GuestPicker
          sessionId={sessionId}
          participants={participants}
          onInvited={(user) => {
            setInviteSuccess(user.username)
            setInviteOpen(false)
          }}
        />
        {inviteError && <p className="tn-body-sm text-[var(--ds-error)] mt-2">{inviteError}</p>}
      </Dialog>
    </Card>
  )
}
