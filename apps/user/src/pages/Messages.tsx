import { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { useSidebarData } from '../contexts/SidebarDataContext'
import { api } from '../services/api'
import { Avatar, Button, Dialog } from '../components/ui'
import { users } from '../data/demo'
import {
  FormSearchIcon, FormCloseIcon, BackIcon, MoreIcon, FormCheckIcon, CheckCheckIcon,
  SendIcon, FormDeleteIcon, VolumeIcon, MuteIcon, VerifiedIcon,
  MessagesIcon, StatusLoadingIcon, RefreshIcon, InboxIcon,
} from '../components/icons'

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)]'

type ConvType = 'text' | 'image' | 'video' | 'post'

type ApiMessage = {
  id: string
  senderId: string
  type: string
  content: string | null
  sharedPostId: string | null
  deliveryStatus: string
  createdAt: string
  deletedAt: string | null
}

type Conversation = {
  id: string
  user: { id: string; name: string; username: string; avatar: string; verified?: boolean }
  last: string
  type: ConvType
  time: string
  ts: number
  unread: number
  online: boolean
  muted: boolean
}

type Msg = {
  id: string
  from: 'me' | 'them'
  text: string
  time: string
  type: string
  status?: 'sent' | 'delivered' | 'read'
  dayKey?: string
  dayLabel?: string
}

function newClientMessageId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

const typeLabel = (t: string) => {
  switch ((t || '').toLowerCase()) {
    case 'image': return 'Photo'
    case 'video': return 'Video'
    case 'post':
    case 'shared_post': return 'Shared post'
    default: return ''
  }
}

const typeChipClass = (t: string) => {
  switch ((t || '').toLowerCase()) {
    case 'image': return 'text-[var(--ds-accent-2)] border-[var(--ds-accent)]/30 bg-[var(--ds-accent)]/10'
    case 'video': return 'text-[var(--ds-accent-2)] border-[var(--ds-accent)]/30 bg-[var(--ds-accent)]/10'
    case 'post':
    case 'shared_post': return 'text-[var(--ds-accent-2)] border-[var(--ds-accent)]/30 bg-[var(--ds-accent)]/10'
    default: return 'text-[var(--ds-text-muted)] border-[var(--ds-border)] bg-[var(--ds-surface)]'
  }
}

export default function Messages() {
  const navigate = useNavigate()
  const { user, isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()
  const { setMessagesUnread, refresh: refreshSidebar } = useSidebarData()
  const [convs, setConvs] = useState<Conversation[]>([])
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<'all' | 'unread'>('all')
  const [active, setActive] = useState<string | null>(null)
  const [mobileShowThread, setMobileShowThread] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [menuOpen, setMenuOpen] = useState<string | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const [newQuery, setNewQuery] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [threadLoading, setThreadLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const threadRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const timeAgo = (ts: number) => {
    if (!ts) return ''
    const diff = (Date.now() - ts) / 1000
    if (diff < 60) return 'now'
    if (diff < 3600) return `${Math.floor(diff / 60)}m`
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  }

  const loadConversations = useCallback(async () => {
    try {
      setError(null)
      const res = await api.get<{ data: { items: any[] } }>('/conversations?limit=50')
      const items = res.data?.items ?? []
      const mapped: Conversation[] = items.map((c: any) => ({
        id: c.id,
        user: {
          id: c.user?.id ?? c.otherParticipant?.id ?? '',
          name: c.user?.name ?? c.otherParticipant?.name ?? c.otherParticipant?.username ?? 'Unknown',
          username: c.user?.username ?? c.otherParticipant?.username ?? '',
          avatar: c.user?.avatar ?? c.otherParticipant?.avatar ?? '',
          verified: c.user?.verified ?? c.otherParticipant?.verified,
        },
        last: c.lastMessage?.content ?? c.last?.content ?? '',
        type: ((c.lastMessage?.type ?? c.last?.type ?? 'text') as string).toLowerCase() as ConvType,
        time: '',
        ts: c.updatedAt ? new Date(c.updatedAt).getTime() : c.lastMessageAt ? new Date(c.lastMessageAt).getTime() : 0,
        unread: c.unreadCount ?? c.unread ?? 0,
        online: !!c.online,
        muted: !!c.muted,
      }))
      setConvs(mapped)
      const total = mapped.reduce((a, c) => a + (c.unread ?? 0), 0)
      setMessagesUnread(total)
      setActive(prev => (prev && mapped.some(c => c.id === prev) ? prev : mapped[0]?.id ?? null))
    } catch (err: any) {
      if (!(err?.statusCode === 401 || err?.status === 401)) {
        setError(err?.message ?? 'Failed to load conversations')
      }
    } finally {
      setLoading(false)
    }
  }, [setMessagesUnread])

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      openAuthModal('login', undefined, '/inbox')
      setLoading(false)
    }
  }, [isAuthenticated, isLoading, openAuthModal])

  useEffect(() => {
    if (isAuthenticated) void loadConversations()
  }, [isAuthenticated, loadConversations])

  const loadMessages = useCallback(async (convId: string) => {
    setThreadLoading(true)
    try {
      const res = await api.get<{ data: { items: ApiMessage[] } }>(`/conversations/${convId}/messages?limit=50`)
      const items = res.data?.items ?? []
      const myId = user?.id ? `user-${user.id}` : null
      const dayLabelFor = (d: Date) => {
        const now = new Date()
        const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
        const diffDays = Math.round((start(now) - start(d)) / 86400000)
        if (diffDays === 0) return 'Today'
        if (diffDays === 1) return 'Yesterday'
        return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: now.getFullYear() !== d.getFullYear() ? 'numeric' : undefined })
      }
      const mapped: Msg[] = items.map((m) => {
        const mine = myId ? m.senderId === myId : false
        const status = (m.deliveryStatus || '').toLowerCase()
        const dt = m.createdAt ? new Date(m.createdAt) : null
        return {
          id: m.id,
          from: (mine ? 'me' : 'them') as 'me' | 'them',
          text: m.deletedAt ? 'This message was deleted' : (m.content ?? (m.type && m.type.toLowerCase() !== 'text' ? `[${typeLabel(m.type)}]` : '')),
          time: dt ? dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
          type: m.type || 'text',
          status: status === 'read' ? 'read' : status === 'delivered' ? 'delivered' : 'sent',
          dayKey: dt ? dt.toDateString() : undefined,
          dayLabel: dt ? dayLabelFor(dt) : undefined,
        }
      })
      setMsgs(mapped)
      await api.patch(`/conversations/${convId}/read`, mapped.length ? { lastMessageId: mapped[mapped.length - 1].id } : {}).catch(() => {})
      setConvs(prev => {
        const next = prev.map(c => (c.id === convId ? { ...c, unread: 0 } : c))
        setMessagesUnread(next.reduce((a, c) => a + c.unread, 0))
        return next
      })
      void refreshSidebar()
    } catch {
      // keep existing thread state on transient failure
    } finally {
      setThreadLoading(false)
    }
  }, [user, refreshSidebar, setMessagesUnread])

  useEffect(() => {
    if (active) void loadMessages(active)
  }, [active, loadMessages])

  useEffect(() => {
    if (pollRef.current) clearInterval(pollRef.current)
    if (!active || !isAuthenticated) return
    pollRef.current = setInterval(() => { void loadMessages(active) }, 8000)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [active, isAuthenticated, loadMessages])

  useEffect(() => {
    if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight
  }, [msgs, active])

  const conv = convs.find(c => c.id === active) || null
  const filtered = convs.filter(c => {
    if (tab === 'unread' && c.unread === 0) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return c.user.name.toLowerCase().includes(q) || c.user.username.toLowerCase().includes(q) || c.last.toLowerCase().includes(q)
  })
  const unreadCount = convs.reduce((a, c) => a + c.unread, 0)

  const openConv = (id: string) => { setActive(id); setMobileShowThread(true); setMenuOpen(null) }
  const back = () => setMobileShowThread(false)

  const markRead = async (id: string) => {
    api.patch(`/conversations/${id}/read`, {}).catch(() => {})
    setConvs(prev => {
      const next = prev.map(c => (c.id === id ? { ...c, unread: 0 } : c))
      setMessagesUnread(next.reduce((a, c) => a + c.unread, 0))
      return next
    })
    void refreshSidebar()
  }

  const toggleMute = (id: string) => setConvs(prev => prev.map(c => (c.id === id ? { ...c, muted: !c.muted } : c)))

  const deleteConv = async (id: string) => {
    api.delete(`/conversations/${id}`).catch(() => {})
    setConvs(prev => prev.filter(c => c.id !== id))
    if (active === id) { setActive(null); setMobileShowThread(false); setMsgs([]) }
    setDeleteTarget(null)
  }

  const newMessageUsers = users.filter(u => {
    const q = newQuery.trim().toLowerCase()
    if (!q) return true
    return u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)
  })

  const startConv = async (u: typeof users[number]) => {
    try {
      const res = await api.post<{ data: { id: string } }>('/conversations', { participantId: u.id, recipientId: u.id })
      const convId = res.data?.id
      await loadConversations()
      if (convId) { setActive(convId); setMobileShowThread(true) }
    } catch (err: any) {
      if (!(err?.statusCode === 401 || err?.status === 401)) setError(err?.message ?? 'Failed to start conversation')
    }
    setNewOpen(false)
    setNewQuery('')
  }

  const growTextarea = () => {
    const el = textRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`
  }

  const sendMsg = async () => {
    const content = text.trim()
    if (!content || !active || sending) return
    setSending(true)
    const optimisticId = `tmp-${Date.now()}`
    const now = new Date()
    const myId = user?.id ? `user-${user.id}` : null
    const dayKey = now.toDateString()
    const hasToday = msgs.some(m => m.dayKey === dayKey)
    setMsgs(prev => [...prev, { id: optimisticId, from: 'me', text: content, time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), type: 'text', status: 'sent', dayKey, dayLabel: hasToday ? undefined : 'Today' }])
    setText('')
    if (textRef.current) textRef.current.style.height = 'auto'
    setConvs(prev => prev.map(c => (c.id === active ? { ...c, last: content, ts: Date.now(), type: 'text' } : c)))
    try {
      const res = await api.post<{ data: ApiMessage }>(`/conversations/${active}/messages`, { type: 'text', content, clientMessageId: newClientMessageId() })
      const m = res.data
      if (m?.id) {
        setMsgs(prev => prev.map(x => x.id === optimisticId ? {
          id: m.id,
          from: (myId && m.senderId === myId ? 'me' : 'me') as 'me' | 'them',
          text: m.content ?? content,
          time: m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          type: m.type || 'text',
          status: 'sent',
        } : x))
      }
    } catch (err: any) {
      setMsgs(prev => prev.filter(x => x.id !== optimisticId))
      setText(content)
      if (!(err?.statusCode === 401 || err?.status === 401)) setError(err?.message ?? 'Send failed')
    } finally {
      setSending(false)
    }
  }

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void sendMsg() }
  }

  const shell = 'h-full flex flex-col overflow-hidden bg-[var(--ds-bg)] text-[var(--ds-text-primary)] relative'
  const glass = panel3d

  if (isLoading || loading) {
    return (
      <div className={clsx(shell, 'items-center justify-center')} style={{ backgroundImage: 'var(--ds-gradient-surface)' }}>
        <div className={clsx(glass, 'rounded-[28px] px-10 py-8 flex flex-col items-center gap-4 relative z-10')}>
          <StatusLoadingIcon size="3xl" color="accent" className="animate-spin" />
          <p className="tn-body-sm text-[var(--ds-text-muted)]">Loading conversations...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className={clsx(shell, 'items-center justify-center px-6')} style={{ backgroundImage: 'var(--ds-gradient-surface)' }}>
        <div className={clsx(glass, 'relative z-10 rounded-[28px] p-8 text-center max-w-sm')}>
          <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-[var(--ds-accent-subtle)] border border-[var(--ds-border-accent)]/20 flex items-center justify-center shadow-[var(--ds-elevation-1)]"><MessagesIcon size="3xl" color="accent" /></div>
          <h2 className="text-lg font-semibold">Sign in to message</h2>
          <p className="text-sm text-[var(--ds-text-muted)] mt-2">Your conversations are available after authentication.</p>
        </div>
      </div>
    )
  }

  if (error && convs.length === 0) {
    return (
      <div className={clsx(shell, 'items-center justify-center px-6')} style={{ backgroundImage: 'var(--ds-gradient-surface)' }}>
        <div className={clsx(glass, 'relative z-10 rounded-[28px] p-6 text-center space-y-3 max-w-sm')}>
          <p className="text-[var(--ds-error)] text-sm">{error}</p>
          <Button variant="secondary" onClick={() => void loadConversations()}><RefreshIcon size="sm" color="secondary" /> Retry</Button>
        </div>
      </div>
    )
  }

  const threadPanel = (
    <div className={`${mobileShowThread ? 'flex' : 'hidden'} md:flex flex-1 flex-col min-w-0 relative z-10`}>
      {conv ? (
        <>
          <div className="mx-3 mt-[calc(var(--ds-safe-top)+12px)] flex min-h-[72px] shrink-0 items-center gap-3 rounded-2xl border px-2 py-2 backdrop-blur-xl md:mx-0 md:mt-0 md:min-h-0 md:rounded-none md:border-x-0 md:border-t-0 md:px-6 md:py-3.5 md:border-b max-md:mx-0 max-md:mt-[var(--ds-safe-top)] max-md:min-h-[56px] max-md:rounded-none max-md:border-x-0 max-md:border-t-0 max-md:border-b max-md:px-3 max-md:py-2" style={{borderColor:'rgba(242,56,104,0.18)', background:'linear-gradient(180deg, rgba(21,24,36,0.85), rgba(12,14,22,0.9))', boxShadow:'0 8px 30px rgba(0,0,0,0.4), 0 -1px 0 rgba(242,56,104,0.08) inset'}}>
            <button type="button" onClick={back} className="md:hidden inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-white/70 transition-all hover:bg-white/[0.1] hover:text-white active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Back to conversations"><BackIcon size="lg" /></button>
            <div className="relative shrink-0 p-[2px] rounded-full" style={{background:'conic-gradient(from 210deg, #F23868, #FF5C9E, #B388FF, #25F4EE, #F23868)', boxShadow:'0 0 14px rgba(242,56,104,0.35)'}}>
              <div className="rounded-full bg-[#0a0714] p-[2px]"><Avatar src={conv.user.avatar} size={44} alt={conv.user.name} /></div>
              {conv.online && <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full ring-2 ring-[#0a0714]" style={{background:'#34D399', boxShadow:'0 0 10px #34D399'}} />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => navigate('/profile/' + conv.user.id)} className="flex min-h-11 w-full min-w-0 items-center rounded-sm font-bold text-white transition-colors hover:text-[#FF8FAB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                  <span className="truncate">{conv.user.name}</span>
                </button>
                {conv.user.verified && <VerifiedIcon size="sm" color="secondary" className="shrink-0" />}
              </div>
              <p className="truncate text-xs font-semibold text-white/50">@{conv.user.username}{conv.online ? <span style={{color:'#34D399'}}> · Online</span> : ''}</p>
            </div>
            <button type="button" onClick={() => void loadMessages(conv.id)} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-white/60 transition-all hover:bg-white/[0.1] hover:text-white active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Refresh thread"><RefreshIcon size="md" color="secondary" /></button>
          </div>

          <div ref={threadRef} className="flex-1 overflow-y-auto p-3 md:p-6 scroll-smooth">
            {threadLoading && msgs.length === 0 ? (
              <div className="flex items-center justify-center py-12"><StatusLoadingIcon size="2xl" color="accent" className="animate-spin" /></div>
            ) : msgs.length === 0 ? (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center text-[var(--ds-text-muted)] gap-3">
                <div className={clsx('w-16 h-16 rounded-2xl flex items-center justify-center', glass)}><MessagesIcon size="2xl" color="accent" /></div>
                <p className="text-sm font-medium text-[var(--ds-text-primary)]">No messages yet</p>
                <p className="text-xs text-[var(--ds-text-muted)]">Send a message to start this conversation.</p>
              </div>
            ) : (
              <div className="max-w-3xl mx-auto space-y-4">
                {msgs.map((m, idx) => {
                  const prev = msgs[idx - 1]
                  const showDay = m.dayLabel && m.dayKey !== prev?.dayKey
                  return (
                    <div key={m.id} className="space-y-3">
                      {showDay && (
                        <div className="flex items-center justify-center py-1">
                          <span className="px-3 py-1.5 rounded-full text-[11px] font-medium text-[var(--ds-text-muted)] bg-[var(--ds-bg-surface)] border border-[var(--ds-border)] shadow-[var(--ds-elevation-1)]">{m.dayLabel}</span>
                        </div>
                      )}
                      <div className={`flex ${m.from === 'me' ? 'justify-end' : 'justify-start'} animate-[fadein_180ms_ease-out] motion-reduce:animate-none`}>
                        <div className={clsx('live-v1 group relative max-w-[84%] md:max-w-[68%] rounded-2xl px-4 py-3 border transition-all duration-[var(--ds-motion-fast)] hover:-translate-y-px motion-reduce:transform-none', m.from === 'me' ? 'text-white rounded-br-md shadow-[0 4px 18px rgba(242,56,104,0.35)]' : 'bg-white/[0.05] border-white/10 text-[var(--ds-text-primary)] rounded-bl-md backdrop-blur-sm')}
                          style={m.from === 'me' ? {background:'linear-gradient(135deg, #F23868, #C2185B)', borderColor:'rgba(255,255,255,0.15)'} : {}}>
                          <div className="text-[14px] leading-relaxed whitespace-pre-wrap break-words">{m.text}</div>
                          {m.type && m.type.toLowerCase() !== 'text' && <span className={`mt-2 inline-flex px-2 py-0.5 rounded-full text-[11px] border ${typeChipClass(m.type)}`}>{typeLabel(m.type)}</span>}
                          <div className={`mt-1.5 flex items-center gap-1.5 text-[11px] ${m.from === 'me' ? 'justify-end text-[var(--ds-text-inverse)]/75' : 'text-[var(--ds-text-muted)]'}`}>
                            <span>{m.time}</span>
                            {m.from === 'me' && (m.status === 'read' ? <CheckCheckIcon size="sm" color="success" aria-label="Read" /> : m.status === 'delivered' ? <CheckCheckIcon size="sm" color="secondary" aria-label="Delivered" /> : <FormCheckIcon size="sm" color="muted" aria-label="Sent" />)}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <form onSubmit={e => { e.preventDefault(); void sendMsg() }} className="shrink-0 border-t border-[var(--ds-border)] bg-[var(--ds-bg-surface)]/90 backdrop-blur-sm p-3 md:p-4">
            <div className="w-full min-w-0">
              <div className={clsx(glass, 'rounded-2xl px-3 py-2 flex items-end gap-2')}>
                <textarea
                  ref={textRef}
                  value={text}
                  onChange={e => { setText(e.target.value); growTextarea() }}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Type a message..."
                  rows={1}
                  className="flex-1 min-h-[44px] max-h-[140px] resize-none bg-transparent text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none py-2.5 px-1 text-sm leading-relaxed"
                  aria-label="Message input"
                />
                <Button type="submit" disabled={!text.trim() || sending} className="h-11 w-11 shrink-0 rounded-xl px-0 text-white transition-all duration-[var(--ds-motion-fast)] disabled:opacity-40" style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 6px 20px rgba(242,56,104,0.45), inset 0 1px 0 rgba(255,255,255,0.22)'}}>
                  {sending ? <StatusLoadingIcon size="md" color="primary" className="animate-spin" /> : <SendIcon size="md" color="primary" />}
                </Button>
              </div>
              {error && <p className="text-xs text-[var(--ds-error)] mt-2 px-1" role="alert">{error}</p>}
            </div>
          </form>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
          <div className="relative mb-6">
            <div className="absolute -inset-5 rounded-full" style={{background:'radial-gradient(circle, rgba(242,56,104,0.22), transparent 70%)', animation:'lv-pulse-ring 2.4s ease-out infinite'}} aria-hidden="true" />
            <div className="relative grid h-24 w-24 place-items-center rounded-[28px]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.2), rgba(179,136,255,0.14))', border:'1px solid rgba(242,56,104,0.35)', boxShadow:'0 0 50px rgba(242,56,104,0.25), inset 0 1px 0 rgba(255,255,255,0.15)', animation:'lv-welcome-in 0.5s cubic-bezier(0.34,1.56,0.64,1)'}}>
              <MessagesIcon size="3xl" color="accent" />
            </div>
          </div>
          <h2 className="text-xl font-black text-white">Your inbox</h2>
          <p className="mt-2 max-w-sm text-sm font-medium leading-relaxed text-white/50">Select a conversation to start messaging, or begin a new one.</p>
          {convs.length === 0 && (
            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full px-6 text-sm font-black text-white transition-all duration-[var(--ds-motion-fast)] hover:scale-[1.03] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
              style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 6px 24px rgba(242,56,104,0.5), inset 0 1px 0 rgba(255,255,255,0.22)'}}
            >
              <SendIcon size="sm" color="primary" /> New message
            </button>
          )}
        </div>
      )}
    </div>
  )

  return (
    <div className={shell} onClick={() => menuOpen && setMenuOpen(null)} style={{ backgroundImage: 'var(--ds-gradient-surface)' }}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64" style={{background:'radial-gradient(ellipse at top, rgba(242,56,104,0.14), transparent 70%), radial-gradient(ellipse at top right, rgba(179,136,255,0.07), transparent 50%)'}} aria-hidden="true" />
      <div className={clsx('relative z-10 shrink-0 md:border-b md:border-[var(--ds-border)] md:bg-[var(--ds-bg-surface)]/85 md:backdrop-blur-sm', mobileShowThread && 'hidden md:block')}>
        <div className="mobile-page md:mx-auto md:max-w-[1600px] md:w-full md:px-6 md:py-4">
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden max-w-[1600px] mx-auto w-full relative z-10">
        <aside className={`w-full md:w-[390px] lg:w-[420px] md:border-r md:border-[var(--ds-border)] flex flex-col overflow-hidden ${mobileShowThread ? 'hidden md:flex' : 'flex'} bg-transparent md:bg-[var(--ds-bg-surface)]/35`}>
          <div className="shrink-0 px-3 py-3 space-y-3 border-b backdrop-blur-sm md:p-5 md:space-y-4" style={{borderColor:'rgba(242,56,104,0.15)', background:'linear-gradient(180deg, rgba(21,24,36,0.6), rgba(12,14,22,0.4))'}}>
            <div className="relative group">
              <FormSearchIcon size="md" color="muted" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)] z-10 transition-colors group-focus-within:text-[var(--ds-accent)]" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search conversations" className="w-full h-11 pl-10 pr-11 rounded-xl text-sm text-white placeholder-white/40 transition-all duration-[var(--ds-motion-fast)]" style={{background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)'}} />
              {search && <button type="button" onClick={() => setSearch('')} className="absolute right-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Clear search"><FormCloseIcon size="sm" color="secondary" /></button>}
            </div>
            <div className="mobile-scroll-row flex gap-2 overflow-x-auto pb-0.5">
              {(['all', 'unread'] as const).map(t => (
                <button key={t} type="button" onClick={() => setTab(t)} className={clsx('min-h-11 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-bold transition-all duration-[var(--ds-motion-fast)] border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', tab === t ? 'text-white border-transparent' : 'bg-white/[0.05] text-[var(--ds-text-muted)] border-white/10 hover:text-white hover:bg-white/[0.08]')} style={tab === t ? {background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 16px rgba(242,56,104,0.45)'} : undefined}>
                  {t === 'all' ? 'All' : `Unread${unreadCount ? ` (${unreadCount})` : ''}`}
                </button>
              ))}
              <button type="button" onClick={() => navigate('/inbox/requests')} className="min-h-11 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-bold transition-all duration-[var(--ds-motion-fast)] border inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" style={{borderColor:'rgba(37,244,238,0.3)', background:'rgba(37,244,238,0.08)', color:'#7DF9F4'}}><InboxIcon size="xs" color="secondary" /> Requests</button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-2 md:p-2 md:space-y-1">
            {filtered.length === 0 ? (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center px-6 text-center">
                <div className="relative mb-6">
                  <div className="absolute -inset-4 rounded-full" style={{background:'radial-gradient(circle, rgba(242,56,104,0.25), transparent 70%)', animation:'lv-pulse-ring 2.4s ease-out infinite'}} aria-hidden="true" />
                  <div className="relative grid h-20 w-20 place-items-center rounded-3xl" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.2), rgba(179,136,255,0.14))', border:'1px solid rgba(242,56,104,0.35)', boxShadow:'0 0 40px rgba(242,56,104,0.25), inset 0 1px 0 rgba(255,255,255,0.15)', animation:'lv-welcome-in 0.5s cubic-bezier(0.34,1.56,0.64,1)'}}>
                    <MessagesIcon size="3xl" color="accent" />
                  </div>
                </div>
                <h3 className="text-lg font-black text-white">
                  {search ? 'No results' : tab === 'unread' ? 'All caught up' : 'No messages yet'}
                </h3>
                <p className="mt-1.5 max-w-[240px] text-[13px] font-medium leading-relaxed text-white/50">
                  {search ? 'Try different keywords.' : tab === 'unread' ? 'No unread messages right now.' : 'Start a conversation — your messages will show up here.'}
                </p>
                {!search && tab === 'all' && (
                  <button
                    type="button"
                    onClick={() => setNewOpen(true)}
                    className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full px-6 text-sm font-black text-white transition-all duration-[var(--ds-motion-fast)] hover:scale-[1.03] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                    style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 6px 24px rgba(242,56,104,0.5), inset 0 1px 0 rgba(255,255,255,0.22)'}}
                  >
                    <SendIcon size="sm" color="primary" /> New message
                  </button>
                )}
              </div>
            ) : filtered.map(c => (
              <div key={c.id} className="relative group">
                <button type="button" onClick={() => openConv(c.id)} className={clsx('live-v1 w-full min-h-[72px] flex items-center gap-3 p-3 pr-14 rounded-2xl text-left border transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', active === c.id ? 'border-[rgba(242,56,104,0.45)] bg-[rgba(242,56,104,0.1)] shadow-[0 0 24px rgba(242,56,104,0.15),var(--ds-elevation-2)]' : 'border-transparent hover:border-[rgba(255,255,255,0.1)] hover:bg-white/[0.04]')} style={active === c.id ? {} : {boxShadow:'0 0 0 1px rgba(255,255,255,0.05)'}}>
                  <div className="relative shrink-0">
                    <div className="rounded-full ring-2 ring-[var(--ds-border-subtle)] shadow-[var(--ds-elevation-1)]"><Avatar src={c.user.avatar} size={44} alt={c.user.name} /></div>
                    {c.online && <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[var(--ds-success)] ring-2 ring-[var(--ds-bg-surface)] shadow-[0_0_0_2px_var(--ds-success-muted)]" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="min-w-0 flex-1 truncate font-semibold text-sm text-[var(--ds-text-primary)]">{c.user.name}</span>
                      {c.user.verified && <VerifiedIcon size="sm" color="secondary" className="shrink-0" />}
                      <span className="shrink-0 text-[11px] text-[var(--ds-text-muted)]">{c.time || timeAgo(c.ts)}</span>
                    </div>
                    <div className="mt-1 flex min-w-0 items-center gap-2 text-xs text-[var(--ds-text-muted)]">
                      {c.type && c.type !== 'text' && <span className={`hidden shrink-0 px-1.5 py-0.5 rounded-full text-[10px] border md:inline-flex ${typeChipClass(c.type)}`}>{typeLabel(c.type)}</span>}
                      <span className="min-w-0 flex-1 truncate">{c.type && c.type !== 'text' ? (c.last || `[${typeLabel(c.type)}]`) : (c.last || 'No messages yet')}</span>
                      {c.unread > 0 && <span className="min-w-[22px] h-[22px] shrink-0 px-1.5 rounded-full text-[11px] font-black flex items-center justify-center" style={{background:'linear-gradient(135deg, #F23868, #FF5C9E)', color:'#fff', boxShadow:'0 0 14px rgba(242,56,104,0.6)'}}>{c.unread}</span>}
                      {c.muted && <MuteIcon size="sm" color="muted" className="shrink-0" />}
                    </div>
                  </div>
                </button>
                <button type="button" onClick={e => { e.stopPropagation(); setMenuOpen(menuOpen === c.id ? null : c.id) }} className="absolute right-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl border border-[var(--ds-border-subtle)] bg-[var(--ds-bg-surface)]/90 text-[var(--ds-text-muted)] shadow-[var(--ds-elevation-1)] hover:bg-[var(--ds-bg-hover)] hover:border-[var(--ds-border)] hover:text-[var(--ds-text-primary)] hover:shadow-[var(--ds-elevation-2)] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Conversation options" aria-haspopup="menu" aria-expanded={menuOpen === c.id}><MoreIcon size="sm" color="secondary" /></button>
                {menuOpen === c.id && (
                  <div role="menu" className={clsx('absolute right-2 top-14 w-52 rounded-2xl p-1.5 z-40', glass)} style={{ backgroundImage: 'var(--ds-gradient-surface)' }} onClick={e => e.stopPropagation()}>
                    <button type="button" role="menuitem" onClick={() => { void markRead(c.id); setMenuOpen(null) }} className="w-full min-h-11 flex items-center gap-3 text-left px-3 py-2.5 text-sm text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)] rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"><FormCheckIcon size="sm" color="success" /> Mark as read</button>
                    <button type="button" role="menuitem" onClick={() => { toggleMute(c.id); setMenuOpen(null) }} className="w-full min-h-11 flex items-center gap-3 text-left px-3 py-2.5 text-sm text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)] rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">{c.muted ? <VolumeIcon size="sm" color="success" /> : <MuteIcon size="sm" color="secondary" />} {c.muted ? 'Unmute' : 'Mute'}</button>
                    <button type="button" role="menuitem" onClick={() => { setDeleteTarget(c.id); setMenuOpen(null) }} className="w-full min-h-11 flex items-center gap-3 text-left px-3 py-2.5 text-sm text-[var(--ds-error)] hover:bg-[var(--ds-error-muted)] rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"><FormDeleteIcon size="sm" color="error" /> Remove from inbox</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </aside>

        <div className="flex-1 min-w-0 flex flex-col bg-[var(--ds-bg)]">
          {threadPanel}
        </div>
      </div>

      <Dialog open={newOpen} onClose={() => { setNewOpen(false); setNewQuery('') }} title="New message">
        <div className="space-y-3">
          <p className="text-xs text-[var(--ds-text-muted)]">Select a user from the available demo list. Backend user-search integration is not wired in this flow.</p>
          <div className="relative">
            <FormSearchIcon size="md" color="muted" className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" />
            <input value={newQuery} onChange={e => setNewQuery(e.target.value)} placeholder="Filter available users" className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[var(--ds-surface)] border border-[var(--ds-border)] text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]/40 focus:border-[var(--ds-accent)]/30 transition-all" />
          </div>
          <div className="max-h-[320px] overflow-y-auto space-y-1">
            {newMessageUsers.length === 0 ? (
              <p className="text-sm text-[var(--ds-text-muted)] text-center py-6">No users found.</p>
            ) : newMessageUsers.map(u => (
              <button key={u.id} onClick={() => void startConv(u)} className="w-full flex items-center gap-3 p-3 rounded-xl border border-transparent hover:border-[var(--ds-border)] hover:bg-[var(--ds-surface)] text-left transition-all">
                <Avatar src={u.avatar} size={40} alt={u.name} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2"><p className="text-sm font-medium truncate text-[var(--ds-text-primary)]">{u.name}</p>{u.verified && <VerifiedIcon size="sm" color="secondary" className="shrink-0" />}</div>
                  <p className="text-xs text-[var(--ds-text-muted)]">@{u.username}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </Dialog>

      <Dialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Remove conversation?">
        <p className="text-sm text-[var(--ds-text-muted)] mb-4">This will remove the conversation from your inbox view.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)} className="min-h-11 text-xs px-4 py-2">Cancel</Button>
          <Button variant="danger" onClick={() => deleteTarget && void deleteConv(deleteTarget)} className="min-h-11 text-xs px-4 py-2">Remove</Button>
        </div>
      </Dialog>
    </div>
  )
}
