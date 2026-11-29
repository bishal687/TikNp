import { useState, type ReactNode } from 'react'
import { Crown, LayoutGrid, UserPlus, Mic, MicOff, PhoneOff } from 'lucide-react'
import type { LiveLayout, LiveParticipant } from '../types/live.types'
import { ParticipantStreamTile } from './ParticipantStreamTile'

export const LIVE_LAYOUT_ORDER: LiveLayout[] = ['2', '4', '6', '9', '16']

export const LIVE_LAYOUT_DIMS: Record<LiveLayout, { cols: number; rows: number }> = {
  '2': { cols: 2, rows: 1 },
  '4': { cols: 2, rows: 2 },
  '6': { cols: 3, rows: 2 },
  '9': { cols: 3, rows: 3 },
  '16': { cols: 4, rows: 4 },
}

const slotsOf = (layout: LiveLayout) => LIVE_LAYOUT_DIMS[layout].cols * LIVE_LAYOUT_DIMS[layout].rows

/** Smallest layout that can display `count` tiles (1 host + guests). */
export function autoLiveLayout(count: number): LiveLayout {
  for (const l of LIVE_LAYOUT_ORDER) {
    if (slotsOf(l) >= count) return l
  }
  return '16'
}

/** Bumps the chosen layout up when there are more tiles than slots. */
export function fitLiveLayout(layout: LiveLayout, count: number): LiveLayout {
  return slotsOf(layout) >= count ? layout : autoLiveLayout(count)
}

interface StageTileSpec {
  key: string
  kind: 'host' | 'guest'
  participant?: LiveParticipant
}

function HostTile({
  name,
  avatarUrl,
  verified,
  children,
}: {
  name: string
  avatarUrl?: string | null
  verified?: boolean
  children?: ReactNode
}) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      {children ?? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2" style={{background:'linear-gradient(180deg, #1b1d2e 0%, #0a0714 100%)'}}>
          {avatarUrl ? (
            <img src={avatarUrl} alt={name} className="h-16 w-16 rounded-full object-cover ring-2 ring-white/25" />
          ) : (
            <div className="grid h-16 w-16 place-items-center rounded-full bg-white/10 text-xl font-bold text-white/80 ring-2 ring-white/15">
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <p className="max-w-[80%] truncate text-sm font-semibold text-white/85">{name}</p>
        </div>
      )}
      <div className="absolute left-1.5 top-1.5 flex items-center gap-1 lv-role-badge lv-role-badge--host">
        <Crown className="h-2.5 w-2.5" />
        HOST
      </div>
      {verified && (
        <div className="lv-role-badge lv-role-badge--cohost absolute bottom-1.5 left-1.5 !text-[8px]">Verified</div>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 pb-1 pt-4">
        <p className="truncate text-[10px] font-bold text-white" style={{textShadow:'0 1px 4px rgba(0,0,0,0.8)'}}>{name}</p>
      </div>
    </div>
  )
}

export function LiveVideoStage({
  layout,
  hostTile,
  hostName,
  hostAvatarUrl,
  hostVerified,
  guests,
  getWhepUrl,
  iceServers,
  canManage = false,
  roomFull = false,
  onAddGuest,
  onToggleGuestAudio,
  onRemoveGuest,
}: {
  layout: LiveLayout
  /** Host stream element (video). When null, an avatar fallback is shown. */
  hostTile?: ReactNode
  hostName: string
  hostAvatarUrl?: string | null
  hostVerified?: boolean
  guests: LiveParticipant[]
  getWhepUrl?: (participantPublicId: string) => string | null
  iceServers?: any[]
  canManage?: boolean
  /** True when the room is at max video-participant capacity. */
  roomFull?: boolean
  onAddGuest?: () => void
  /** Host moderation: toggle a guest's audio. */
  onToggleGuestAudio?: (participant: LiveParticipant) => void
  /** Host moderation: disconnect a guest from the stage. */
  onRemoveGuest?: (participant: LiveParticipant) => void
}) {
  const [focusKey, setFocusKey] = useState<string | null>(null)

  const count = 1 + guests.length
  const effective = fitLiveLayout(layout, count)
  const { cols, rows } = LIVE_LAYOUT_DIMS[effective]
  const slots = cols * rows

  const visibleGuests = guests.slice(0, Math.max(0, slots - 1))
  const overflow = guests.length - visibleGuests.length

  const tiles: StageTileSpec[] = [
    { key: 'host', kind: 'host' },
    ...visibleGuests.map(p => ({ key: p.publicId, kind: 'guest' as const, participant: p })),
  ]

  const renderTile = (tile: StageTileSpec) => {
    if (tile.kind === 'host') {
      return (
        <HostTile key={tile.key} name={hostName} avatarUrl={hostAvatarUrl} verified={hostVerified}>
          {hostTile}
        </HostTile>
      )
    }
    const p = tile.participant!
    const guestAudioOff = p.mediaState?.audio === false
    return (
      <div key={tile.key} className="relative h-full w-full">
        <ParticipantStreamTile
          participant={p}
          whepUrl={getWhepUrl?.(p.publicId) ?? null}
          iceServers={iceServers}
          fill
          onClick={() => setFocusKey(prev => (prev === p.publicId ? null : p.publicId))}
        />
        {canManage && (onToggleGuestAudio || onRemoveGuest) && (
          <div className="absolute right-1 top-1 z-10 flex gap-1">
            {onToggleGuestAudio && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onToggleGuestAudio(p) }}
                aria-label={guestAudioOff ? 'Unmute guest' : 'Mute guest'}
                title={guestAudioOff ? 'Unmute guest' : 'Mute guest'}
                className={`grid h-6 w-6 place-items-center rounded-full backdrop-blur-sm ring-1 transition ${guestAudioOff ? 'bg-amber-500/80 text-white ring-amber-300/50' : 'bg-black/55 text-white/85 ring-white/15 hover:bg-black/75'}`}
              >
                {guestAudioOff ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
              </button>
            )}
            {onRemoveGuest && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onRemoveGuest(p) }}
                aria-label="Disconnect guest"
                title="Disconnect guest"
                className="grid h-6 w-6 place-items-center rounded-full bg-rose-600/85 text-white backdrop-blur-sm ring-1 ring-rose-300/40 transition hover:bg-rose-600"
              >
                <PhoneOff className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  // ── Focus mode: one tile large, the rest in a bottom strip ──
  const focused = focusKey ? tiles.find(t => t.key === focusKey) ?? null : null
  if (focused) {
    const others = tiles.filter(t => t.key !== focused.key)
    return (
      <div className="absolute inset-0 z-[5] flex flex-col gap-1 bg-black p-1">
        <div className="relative min-h-0 flex-1">{renderTile(focused)}</div>
        {others.length > 0 && (
          <div className="flex h-20 shrink-0 gap-1 overflow-x-auto">
            {others.map(t => (
              <button key={t.key} type="button" onClick={() => setFocusKey(t.key)} className="relative h-full w-32 shrink-0 overflow-hidden rounded-lg border border-white/15">
                {t.kind === 'host' ? (
                  <HostTile name={hostName} avatarUrl={hostAvatarUrl} verified={hostVerified}>{hostTile}</HostTile>
                ) : (
                  <ParticipantStreamTile participant={t.participant!} whepUrl={getWhepUrl?.(t.participant!.publicId) ?? null} iceServers={iceServers} fill />
                )}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => setFocusKey(null)}
          className="absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-sm"
        >
          <LayoutGrid className="h-3.5 w-3.5" /> Back to grid
        </button>
      </div>
    )
  }

  // ── Grid mode ──
  const emptySlots = Math.max(0, slots - tiles.length - (overflow > 0 ? 1 : 0))
  return (
    <div
      className="absolute inset-0 z-[5] grid gap-[3px] bg-black p-[3px]"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0,1fr))` }}
    >
      {tiles.map(renderTile)}

      {overflow > 0 && (
        <div className="relative flex items-center justify-center overflow-hidden rounded-lg border border-white/15" style={{background:'rgba(5,7,13,0.6)'}}>
          <span className="flex items-center gap-1 text-sm font-bold text-white/75"><Users2Icon /> +{overflow}</span>
        </div>
      )}

      {canManage && !roomFull && onAddGuest
        ? Array.from({ length: emptySlots }).map((_, i) => (
            <button
              key={`add-${i}`}
              type="button"
              onClick={onAddGuest}
              className="lv-add-slot"
            >
              <UserPlus className="h-5 w-5" />
              Add guest
            </button>
          ))
        : Array.from({ length: emptySlots }).map((_, i) => (
            <div key={`empty-${i}`} className="rounded-lg" style={{background:'rgba(255,255,255,0.02)'}} />
          ))}
    </div>
  )
}

function Users2Icon() {
  return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
}
