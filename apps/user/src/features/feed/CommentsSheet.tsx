import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BadgeCheck, ChevronDown, ChevronUp, Heart, Loader2, MessageCircle, Reply, Send, X } from 'lucide-react'
import { api } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'
import { useRequireAuth } from '../../hooks/useRequireAuth'

type CommentUser = {
  id: string
  username: string
  displayName: string | null
  avatarUrl: string | null
  isVerified: boolean
}

type ThreadComment = {
  id: string
  content: string
  createdAt: string
  user: CommentUser
  replies: ThreadComment[]
  likeCount: number
  isLiked: boolean
}

function unwrap<T>(response: any): T {
  return (response?.data ?? response) as T
}

function normalizeComment(value: any): ThreadComment {
  return {
    id: String(value?.id ?? crypto.randomUUID()),
    content: String(value?.content ?? ''),
    createdAt: value?.createdAt ?? new Date().toISOString(),
    user: {
      id: String(value?.user?.id ?? ''),
      username: value?.user?.username ?? 'user',
      displayName: value?.user?.displayName ?? value?.user?.fullName ?? null,
      avatarUrl: value?.user?.avatarUrl ?? value?.user?.avatar ?? null,
      isVerified: !!(value?.user?.isVerified ?? value?.user?.verified),
    },
    replies: Array.isArray(value?.replies) ? value.replies.map(normalizeComment) : [],
    likeCount: Number(value?.likeCount ?? value?.likes ?? 0),
    isLiked: !!(value?.isLiked ?? value?.liked),
  }
}

function formatAge(value: string) {
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return ''
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000))
  if (seconds < 60) return 'now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`
  if (seconds < 2592000) return `${Math.floor(seconds / 604800)}w`
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function CommentAvatar({ user, size = 36 }: { user: CommentUser; size?: number }) {
  const [failed, setFailed] = useState(false)
  const initial = (user.displayName || user.username || '?').trim().charAt(0).toUpperCase()
  return (
    <div
      className="comments-avatar grid shrink-0 place-items-center overflow-hidden rounded-full border border-white/15 bg-gradient-to-br from-[#3a2335] to-[#1b2630] font-bold text-white/80"
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }}
      aria-hidden="true"
    >
      {user.avatarUrl && !failed ? (
        <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <span>{initial || '?'}</span>
      )}
    </div>
  )
}

export function CommentsSheet({
  postId,
  initialCount,
  open,
  onClose,
  onCommentAdded,
}: {
  postId: string
  initialCount: number
  open: boolean
  onClose: () => void
  onCommentAdded?: () => void
}) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const { user } = useAuth()
  const { requireAuth } = useRequireAuth()
  const [comments, setComments] = useState<ThreadComment[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [expandedReplies, setExpandedReplies] = useState<Set<string>>(new Set())
  const [replyingTo, setReplyingTo] = useState<{ id: string; username: string } | null>(null)
  const [composerText, setComposerText] = useState('')
  const [composerError, setComposerError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [addedCount, setAddedCount] = useState(0)

  useEffect(() => {
    if (!open || !postId) return
    let cancelled = false
    setLoading(true)
    setError(null)
    setComments([])
    setNextCursor(null)
    setHasMore(false)
    setReplyingTo(null)
    setComposerText('')
    setComposerError(null)
    setAddedCount(0)
    void api.get<any>(`/posts/${encodeURIComponent(postId)}/comments?limit=20`)
      .then(response => {
        if (cancelled) return
        const payload = unwrap<any>(response)
        const items = Array.isArray(payload?.items) ? payload.items : []
        setComments(items.map(normalizeComment))
        setNextCursor(payload?.pagination?.nextCursor ?? null)
        setHasMore(!!payload?.pagination?.hasMore)
      })
      .catch((loadError: any) => {
        if (!cancelled) setError(loadError?.message || 'Could not load comments.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [open, postId, reloadKey])

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const nodes = panelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')
      if (!nodes?.length) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [open, onClose])

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return
    setLoadingMore(true)
    setError(null)
    try {
      const response = await api.get<any>(`/posts/${encodeURIComponent(postId)}/comments?limit=20&cursor=${encodeURIComponent(nextCursor)}`)
      const payload = unwrap<any>(response)
      const items: ThreadComment[] = Array.isArray(payload?.items) ? payload.items.map(normalizeComment) : []
      setComments(previous => {
        const known = new Set(previous.map(comment => comment.id))
        return [...previous, ...items.filter(comment => !known.has(comment.id))]
      })
      setNextCursor(payload?.pagination?.nextCursor ?? null)
      setHasMore(!!payload?.pagination?.hasMore)
    } catch (loadError: any) {
      setError(loadError?.message || 'Could not load more comments.')
    } finally {
      setLoadingMore(false)
    }
  }, [loadingMore, nextCursor, postId])

  const submitComment = async () => {
    if (!requireAuth({ action: 'comment on this video' })) return
    const content = composerText.trim()
    if (!content || submitting) return
    setSubmitting(true)
    setComposerError(null)
    try {
      const response = await api.post<any>(
        replyingTo
          ? `/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(replyingTo.id)}/replies`
          : `/posts/${encodeURIComponent(postId)}/comments`,
        { content },
      )
      const created = normalizeComment(unwrap<any>(response))
      if (replyingTo) {
        setComments(previous => previous.map(comment => comment.id === replyingTo.id
          ? { ...comment, replies: [...comment.replies, created] }
          : comment))
        setExpandedReplies(previous => new Set(previous).add(replyingTo.id))
      } else {
        setComments(previous => [created, ...previous])
      }
      setComposerText('')
      setReplyingTo(null)
      setAddedCount(previous => previous + 1)
      onCommentAdded?.()
    } catch (submitError: any) {
      setComposerError(submitError?.message || 'Could not post your comment.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  const count = Math.max(initialCount + addedCount, comments.length)
  const currentUser: CommentUser = {
    id: user?.id ?? 'me',
    username: user?.username ?? 'you',
    displayName: user?.fullName ?? null,
    avatarUrl: user?.avatarUrl ?? null,
    isVerified: !!user?.isVerified,
  }

  return createPortal(
    <div className="fixed inset-0 z-[45] flex items-end justify-center md:hidden" onClick={onClose}>
      <div className="absolute inset-0 bg-black/65 backdrop-blur-[3px]" aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="comments-sheet-panel tt-sheet-up relative flex h-[82dvh] max-h-[820px] w-full flex-col overflow-hidden border-t border-white/15 text-white shadow-[0_-24px_80px_rgba(0,0,0,0.62)]"
        onClick={event => event.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-11 shrink-0 rounded-full bg-white/30" aria-hidden="true" />
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <h2 id={titleId} className="text-[18px] font-extrabold tracking-[-0.02em]">Comments</h2>
            <span className="rounded-full border border-white/10 bg-white/[0.08] px-2 py-0.5 text-[11px] font-bold tabular-nums text-white/65">{count.toLocaleString()}</span>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.07] text-white/70 transition hover:bg-white/15 hover:text-white active:scale-90"
          >
            <X size={19} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
          {loading ? (
            <div className="space-y-5 py-3" aria-label="Loading comments">
              {[0, 1, 2].map(index => (
                <div key={index} className="flex animate-pulse gap-3">
                  <div className="h-9 w-9 shrink-0 rounded-full bg-white/10" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 w-28 rounded bg-white/10" />
                    <div className="h-3 w-full rounded bg-white/[0.07]" />
                    <div className="h-3 w-2/3 rounded bg-white/[0.07]" />
                  </div>
                </div>
              ))}
            </div>
          ) : error && comments.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <MessageCircle size={34} className="mb-3 text-white/25" />
              <p className="text-sm font-semibold text-white/80">Comments unavailable</p>
              <p className="mt-1 text-xs text-white/45">{error}</p>
              <button type="button" onClick={() => setReloadKey(value => value + 1)} className="mt-4 rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/15">
                Try again
              </button>
            </div>
          ) : comments.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <MessageCircle size={36} className="mb-3 text-white/25" />
              <p className="text-sm font-bold text-white/85">No comments yet</p>
              <p className="mt-1 text-xs leading-relaxed text-white/45">Start the conversation and share what you think.</p>
              <button type="button" onClick={() => textareaRef.current?.focus()} className="mt-4 rounded-full bg-[#F23868] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#ff456b]">
                Write a comment
              </button>
            </div>
          ) : (
            <div className="space-y-6 py-1">
              {comments.map(comment => (
                <article key={comment.id} className="comments-comment flex gap-3">
                  <CommentAvatar user={comment.user} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
                      <span className="font-bold text-white/90">{comment.user.displayName || comment.user.username}</span>
                      {comment.user.isVerified && <BadgeCheck size={13} className="shrink-0 text-[#25F4EE]" aria-label="Verified" />}
                      <span className="text-white/40">@{comment.user.username}</span>
                      {formatAge(comment.createdAt) && <span className="text-white/35">· {formatAge(comment.createdAt)}</span>}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-[1.45] text-white/85">{comment.content || 'Comment deleted'}</p>
                    <div className="mt-2 flex items-center gap-5 text-[11px] font-semibold text-white/45">
                      <span className={`comments-like inline-flex items-center gap-1 ${comment.isLiked ? 'is-active text-[#F23868]' : ''}`}>
                        <Heart size={13} fill={comment.isLiked ? 'currentColor' : 'none'} /> {comment.likeCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingTo({ id: comment.id, username: comment.user.username })
                          setComposerError(null)
                          setTimeout(() => textareaRef.current?.focus(), 0)
                        }}
                        className="inline-flex items-center gap-1 transition hover:text-white"
                      >
                        <Reply size={13} /> Reply
                      </button>
                      {comment.replies.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setExpandedReplies(previous => {
                            const next = new Set(previous)
                            if (next.has(comment.id)) next.delete(comment.id)
                            else next.add(comment.id)
                            return next
                          })}
                          className="inline-flex items-center gap-1 text-[#25F4EE] transition hover:text-white"
                          aria-expanded={expandedReplies.has(comment.id)}
                        >
                          {expandedReplies.has(comment.id) ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          {expandedReplies.has(comment.id) ? 'Hide replies' : `${comment.replies.length} ${comment.replies.length === 1 ? 'reply' : 'replies'}`}
                        </button>
                      )}
                    </div>

                    {expandedReplies.has(comment.id) && comment.replies.length > 0 && (
                      <div className="comments-replies mt-3 space-y-3 border-l border-white/15 pl-3">
                        {comment.replies.map(reply => (
                          <div key={reply.id} className="flex gap-2">
                            <CommentAvatar user={reply.user} size={28} />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px]">
                                <span className="font-bold text-white/85">{reply.user.displayName || reply.user.username}</span>
                                {reply.user.isVerified && <BadgeCheck size={11} className="text-[#25F4EE]" aria-label="Verified" />}
                                <span className="text-white/35">@{reply.user.username}</span>
                                {formatAge(reply.createdAt) && <span className="text-white/30">· {formatAge(reply.createdAt)}</span>}
                              </div>
                              <p className="mt-0.5 whitespace-pre-wrap break-words text-[12px] leading-relaxed text-white/75">{reply.content || 'Reply deleted'}</p>
                              <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-white/35">
                                <Heart size={11} fill={reply.isLiked ? 'currentColor' : 'none'} /> {reply.likeCount}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              ))}
              {error && <p className="py-2 text-center text-xs text-red-300">{error}</p>}
              {hasMore && (
                <button
                  type="button"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                  className="mx-auto flex items-center gap-2 rounded-full bg-white/[0.07] px-4 py-2 text-xs font-bold text-white/70 transition hover:bg-white/15 hover:text-white disabled:opacity-50"
                >
                  {loadingMore && <Loader2 size={14} className="animate-spin" />}
                  {loadingMore ? 'Loading…' : 'Load more comments'}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="comments-composer shrink-0 border-t border-white/10 px-4 pb-[calc(0.85rem+var(--ds-safe-bottom,0px))] pt-3">
          {replyingTo && (
            <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.06] px-3 py-2 text-[11px] text-white/55">
              <span className="truncate">Replying to <span className="font-semibold text-[#25F4EE]">@{replyingTo.username}</span></span>
              <button type="button" onClick={() => { setReplyingTo(null); setComposerText(''); setComposerError(null) }} aria-label="Cancel reply" className="grid h-6 w-6 shrink-0 place-items-center rounded-full hover:bg-white/10 hover:text-white">
                <X size={13} />
              </button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <CommentAvatar user={currentUser} size={32} />
            <div className="min-w-0 flex-1">
              <textarea
                ref={textareaRef}
                value={composerText}
                onChange={event => {
                  setComposerText(event.target.value)
                  if (composerError) setComposerError(null)
                }}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    void submitComment()
                  }
                }}
                placeholder={replyingTo ? 'Write a reply…' : 'Add a comment…'}
                maxLength={500}
                rows={1}
                className="comments-input max-h-24 min-h-11 w-full resize-none rounded-2xl border border-white/10 bg-white/[0.07] px-3.5 py-3 text-[13px] leading-5 text-white outline-none placeholder:text-white/35 focus:border-[#F23868]/70 focus:ring-2 focus:ring-[#F23868]/20"
              />
              {composerError && <p className="mt-1 text-[10px] text-red-300">{composerError}</p>}
            </div>
            <button
              type="button"
              onClick={() => void submitComment()}
              disabled={!composerText.trim() || submitting}
              aria-label={replyingTo ? 'Post reply' : 'Post comment'}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-[#F23868] shadow-[0_6px_18px_rgba(242,56,104,0.24)] transition hover:bg-[#fff3f6] active:scale-90 disabled:cursor-not-allowed disabled:opacity-35"
            >
              {submitting ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
