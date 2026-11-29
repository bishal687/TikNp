import { useCallback, useEffect, useState } from 'react'
import { Ban, Flag, Share2, UserCheck, UserPlus } from 'lucide-react'
import { api } from '../../../services/api'
import { useAuth } from '../../../contexts/AuthContext'
import { useRequireAuth } from '../../../hooks/useRequireAuth'
import { Button, Dialog, IconButton, Select, Textarea, Toast } from '../../../components/ui'
import { liveApi } from '../api/liveApi'
import type { LiveSession } from '../types/live.types'

type FollowState = 'none' | 'accepted' | 'pending' | 'blocked'

function isUuid(value?: string | null): value is string {
  return !!value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

export function LiveSocialActions({
  session,
  targetUserId,
  messageId,
  compact = false,
  showSafety = true,
  safetyOnly = false,
  onBlocked,
}: {
  session: LiveSession
  targetUserId?: string
  messageId?: string
  compact?: boolean
  showSafety?: boolean
  safetyOnly?: boolean
  onBlocked?: () => void
}) {
  const { user, isAuthenticated } = useAuth()
  const { requireAuth } = useRequireAuth()
  const target = targetUserId || session.creator?.id || ''
  const isSelf = !!user?.id && user.id === target
  const canUseSocialApi = isUuid(target)
  const [followState, setFollowState] = useState<FollowState>('none')
  const [followLoading, setFollowLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [blockOpen, setBlockOpen] = useState(false)
  const [category, setCategory] = useState('harassment')
  const [description, setDescription] = useState('')
  const [toast, setToast] = useState<{ message: string; error?: boolean } | null>(null)

  useEffect(() => {
    if (!isAuthenticated || !canUseSocialApi || isSelf || safetyOnly) {
      setFollowState('none')
      return
    }
    let cancelled = false
    setFollowLoading(true)
    void api.get<any>(`/users/${encodeURIComponent(target)}/follow-status`)
      .then(res => {
        if (cancelled) return
        const data = res?.data ?? res
        setFollowState(data?.isBlocked ? 'blocked' : data?.status === 'pending' ? 'pending' : data?.isFollowing ? 'accepted' : 'none')
      })
      .catch(() => { if (!cancelled) setFollowState('none') })
      .finally(() => { if (!cancelled) setFollowLoading(false) })
    return () => { cancelled = true }
  }, [isAuthenticated, canUseSocialApi, isSelf, safetyOnly, target])

  const toggleFollow = useCallback(async () => {
    if (!requireAuth({ action: 'follow creators' }) || !canUseSocialApi) return
    setFollowLoading(true)
    try {
      if (followState === 'accepted') {
        await api.delete(`/users/${encodeURIComponent(target)}/follow`)
        setFollowState('none')
      } else {
        const res = await api.post<any>(`/users/${encodeURIComponent(target)}/follow`, { userId: target })
        const data = res?.data ?? res
        setFollowState(data?.status === 'pending' ? 'pending' : 'accepted')
      }
    } catch (err: any) {
      setToast({ message: err?.message || 'Unable to update follow', error: true })
    } finally {
      setFollowLoading(false)
    }
  }, [canUseSocialApi, followState, requireAuth, target])

  const share = useCallback(async () => {
    const url = `${window.location.origin}/live/${encodeURIComponent(session.id)}`
    try {
      if (navigator.share) {
        await navigator.share({ title: session.title, text: `Watch ${session.title} on TikNP LIVE`, url })
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url)
        setToast({ message: 'LIVE link copied' })
      } else {
        setToast({ message: url })
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') setToast({ message: 'Unable to share this LIVE', error: true })
    }
  }, [session.id, session.title])

  const submitReport = useCallback(async () => {
    if (!requireAuth({ action: 'report LIVE content' })) return
    setActionLoading(true)
    try {
      await liveApi.reportLive(session.id, { category, description: description.trim() || undefined, targetUserId: canUseSocialApi ? target : undefined, messageId })
      setReportOpen(false)
      setDescription('')
      setToast({ message: 'Report submitted' })
    } catch (err: any) {
      setToast({ message: err?.message || 'Unable to submit report', error: true })
    } finally {
      setActionLoading(false)
    }
  }, [canUseSocialApi, category, description, messageId, requireAuth, session.id, target])

  const block = useCallback(async () => {
    if (!requireAuth({ action: 'block users' }) || !canUseSocialApi) return
    setActionLoading(true)
    try {
      await api.post(`/users/${encodeURIComponent(target)}/block`, {})
      setFollowState('blocked')
      setBlockOpen(false)
      setToast({ message: 'User blocked' })
      onBlocked?.()
    } catch (err: any) {
      setToast({ message: err?.message || 'Unable to block user', error: true })
    } finally {
      setActionLoading(false)
    }
  }, [canUseSocialApi, onBlocked, requireAuth, target])

  if (compact && !safetyOnly) {
    return (
      <>
        <div className="flex items-center gap-1.5">
          {!isSelf && canUseSocialApi && followState !== 'blocked' && (
            <Button variant="outline" className="px-3 py-1.5 text-xs" loading={followLoading} onClick={toggleFollow}>
              {followState === 'accepted' ? 'Following' : followState === 'pending' ? 'Requested' : 'Follow'}
            </Button>
          )}
          <IconButton label="Share LIVE" onClick={share} className="h-8 w-8 rounded-full"><Share2 className="h-3.5 w-3.5" /></IconButton>
        </div>
        {toast && <Toast message={toast.message} variant={toast.error ? 'error' : 'success'} onClose={() => setToast(null)} />}
      </>
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {!safetyOnly && !isSelf && canUseSocialApi && followState !== 'blocked' && (
          <Button variant="outline" className="px-3 py-2 text-xs" loading={followLoading} onClick={toggleFollow} iconLeft={followState === 'accepted' ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}>
            {followState === 'accepted' ? 'Following' : followState === 'pending' ? 'Requested' : 'Follow'}
          </Button>
        )}
        {!safetyOnly && <Button variant="outline" className="px-3 py-2 text-xs" onClick={share} iconLeft={<Share2 className="h-3.5 w-3.5" />}>Share</Button>}
        {showSafety && !isSelf && canUseSocialApi && (
          <>
            <Button variant="ghost" className="px-3 py-2 text-xs" onClick={() => requireAuth({ action: 'report LIVE content' }) && setReportOpen(true)} iconLeft={<Flag className="h-3.5 w-3.5" />}>Report</Button>
            <Button variant="ghost" className="px-3 py-2 text-xs text-[var(--ds-error)]" onClick={() => requireAuth({ action: 'block users' }) && setBlockOpen(true)} iconLeft={<Ban className="h-3.5 w-3.5" />}>Block</Button>
          </>
        )}
      </div>

      <Dialog open={reportOpen} onClose={() => setReportOpen(false)} title="Report LIVE content">
        <div className="space-y-3">
          <Select label="Reason" value={category} onChange={event => setCategory(event.target.value)} options={[
            { value: 'spam', label: 'Spam' },
            { value: 'harassment', label: 'Harassment or bullying' },
            { value: 'hate', label: 'Hate speech' },
            { value: 'violence', label: 'Violence' },
            { value: 'sexual', label: 'Sexual content' },
            { value: 'self_harm', label: 'Self-harm' },
            { value: 'misinformation', label: 'Misinformation' },
            { value: 'other', label: 'Other' },
          ]} />
          <Textarea label="Details (optional)" value={description} onChange={event => setDescription(event.target.value)} maxLength={1000} rows={4} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReportOpen(false)} disabled={actionLoading}>Cancel</Button>
            <Button onClick={submitReport} loading={actionLoading}>Submit report</Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={blockOpen} onClose={() => setBlockOpen(false)} title="Block user?">
        <p className="tn-body-sm text-[var(--ds-text-secondary)]">They will be removed from your LIVE discovery and chat. Existing media playback will stop when you leave this room.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setBlockOpen(false)} disabled={actionLoading}>Cancel</Button>
          <Button variant="danger" onClick={block} loading={actionLoading}>Block</Button>
        </div>
      </Dialog>

      {toast && <Toast message={toast.message} variant={toast.error ? 'error' : 'success'} onClose={() => setToast(null)} />}
    </>
  )
}
