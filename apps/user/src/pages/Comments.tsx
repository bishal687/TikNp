import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useRequireAuth } from '../hooks/useRequireAuth'
import { Avatar, Button, Dialog, EmptyState, Skeleton } from '../components/ui'
import { videos } from './VideoDetail'
import {
  LikeIcon, FormReplyIcon, MoreIcon, FormSendIcon, FormDeleteIcon,
  FormEditIcon, FormFlagIcon, FormCopyIcon, ChevronDownIcon, ChevronUpIcon,
  CommentIcon, FormCloseIcon,
} from '../components/icons'


type CommentUser = {
  id: string
  name: string
  username: string
  avatar: string
  verified?: boolean
}

type ReplyItem = {
  id: string
  user: CommentUser
  text: string
  createdAt: string
  likes: number
  liked: boolean
}

type CommentItem = {
  id: string
  user: CommentUser
  text: string
  createdAt: string
  likes: number
  liked: boolean
  replies: ReplyItem[]
  repliesExpanded: boolean
  editing: boolean
  editText: string
}

const commentUsers: CommentUser[] = [
  { id: 'u1', name: 'Aarav Sharma', username: 'aarav', avatar: 'https://i.pravatar.cc/100?img=2', verified: true },
  { id: 'u2', name: 'Sita Rai', username: 'sita', avatar: 'https://i.pravatar.cc/100?img=5', verified: true },
  { id: 'u3', name: 'Bikash Thapa', username: 'bikash', avatar: 'https://i.pravatar.cc/100?img=8' },
  { id: 'u4', name: 'Comedy Junction', username: 'comedyjn', avatar: 'https://i.pravatar.cc/100?img=14', verified: true },
  { id: 'u5', name: 'Gaming Nepal', username: 'gamingnepal', avatar: 'https://i.pravatar.cc/100?img=22' },
]

const me: CommentUser = { id: 'me', name: 'You', username: 'you', avatar: 'https://i.pravatar.cc/100?img=1' }

const seedComments: CommentItem[] = [
  {
    id: 'c1',
    user: commentUsers[0],
    text: 'Incredible view! Pokhara never disappoints. The colors at sunrise are unreal.',
    createdAt: '2h',
    likes: 12,
    liked: false,
    replies: [
      { id: 'r1', user: commentUsers[1], text: 'Totally agree, I was there last week!', createdAt: '1h', likes: 4, liked: false },
      { id: 'r2', user: commentUsers[2], text: 'What camera did you use for this?', createdAt: '45m', likes: 2, liked: false },
    ],
    repliesExpanded: false,
    editing: false,
    editText: '',
  },
  {
    id: 'c2',
    user: commentUsers[1],
    text: 'This made my day. Adding Pokhara to my bucket list!',
    createdAt: '1h',
    likes: 5,
    liked: false,
    replies: [],
    repliesExpanded: false,
    editing: false,
    editText: '',
  },
  {
    id: 'c3',
    user: commentUsers[3],
    text: 'Great camera work and color grading. The pacing is perfect too.',
    createdAt: '45m',
    likes: 3,
    liked: false,
    replies: [
      { id: 'r3', user: me, text: 'Thank you! Glad you enjoyed it.', createdAt: '30m', likes: 1, liked: false },
    ],
    repliesExpanded: false,
    editing: false,
    editText: '',
  },
  {
    id: 'c4',
    user: me,
    text: 'Thanks everyone for the love! More Nepal travel content coming soon.',
    createdAt: '20m',
    likes: 8,
    liked: false,
    replies: [],
    repliesExpanded: false,
    editing: false,
    editText: '',
  },
]

const reportReasons = ['Spam', 'Harassment', 'Hate speech', 'Inappropriate content', 'Misinformation', 'Other']

const MAX_CHARS = 500

function sortComments(list: CommentItem[], mode: string): CommentItem[] {
  const copy = [...list]
  if (mode === 'newest') return copy.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  if (mode === 'likes') return copy.sort((a, b) => b.likes - a.likes)
  // relevant: most replies + likes heuristic
  return copy.sort((a, b) => b.likes + b.replies.length * 2 - (a.likes + a.replies.length * 2))
}

export default function Comments() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { requireAuth } = useRequireAuth()
  const video = videos.find(v => v.id === id) || videos[0] || { id: id || 'demo', caption: 'Demo post', creator: { id: 'demo', name: 'Creator', username: 'creator', avatar: 'https://i.pravatar.cc/100?img=1', verified: false }, likes: 0, comments: 0, shares: 0, saves: 0, views: 0, hashtags: [], createdAt: new Date().toISOString() }

  const [pageLoading, setPageLoading] = useState(true)
  const [comments, setComments] = useState<CommentItem[]>(seedComments.map(c => ({ ...c, replies: c.replies.map(r => ({ ...r })) })))
  const [composerText, setComposerText] = useState('')
  const [composerError, setComposerError] = useState('')
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replyError, setReplyError] = useState('')
  const [sort, setSort] = useState<'relevant' | 'newest' | 'likes'>('relevant')
  const [menuOpen, setMenuOpen] = useState<string | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState(reportReasons[0])
  const [reportSubmitted, setReportSubmitted] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: 'comment' | 'reply'; id: string; parentId?: string } | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const t = setTimeout(() => setPageLoading(false), 400)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    // reset when video changes
    setComments(seedComments.map(c => ({ ...c, replies: c.replies.map(r => ({ ...r })) })))
    setComposerText('')
    setReplyingTo(null)
    setReplyText('')
  }, [video.id])

  const sorted = sortComments(comments, sort)

  const submitComment = () => {
    if (!requireAuth({ action: 'comment on this video' })) return
    const trimmed = composerText.trim()
    if (!trimmed) {
      setComposerError('Comment cannot be empty.')
      return
    }
    if (trimmed.length > MAX_CHARS) {
      setComposerError(`Comment is too long (max ${MAX_CHARS} characters).`)
      return
    }
    setComposerError('')
    const newComment: CommentItem = {
      id: String(Date.now()),
      user: me,
      text: trimmed,
      createdAt: 'now',
      likes: 0,
      liked: false,
      replies: [],
      repliesExpanded: false,
      editing: false,
      editText: '',
    }
    setComments(prev => [newComment, ...prev])
    setComposerText('')
  }

  const submitReply = (parentId: string) => {
    if (!requireAuth({ action: 'reply to this comment' })) return
    const trimmed = replyText.trim()
    if (!trimmed) {
      setReplyError('Reply cannot be empty.')
      return
    }
    if (trimmed.length > MAX_CHARS) {
      setReplyError(`Reply is too long (max ${MAX_CHARS} characters).`)
      return
    }
    setReplyError('')
    const newReply: ReplyItem = {
      id: String(Date.now()),
      user: me,
      text: trimmed,
      createdAt: 'now',
      likes: 0,
      liked: false,
    }
    setComments(prev =>
      prev.map(c =>
        c.id === parentId
          ? { ...c, replies: [...c.replies, newReply], repliesExpanded: true }
          : c
      )
    )
    setReplyingTo(null)
    setReplyText('')
  }

  const toggleCommentLike = (cid: string) => {
    if (!requireAuth({ action: 'like this comment' })) return
    setComments(prev =>
      prev.map(c =>
        c.id === cid ? { ...c, liked: !c.liked, likes: c.liked ? c.likes - 1 : c.likes + 1 } : c
      )
    )
  }

  const toggleReplyLike = (cid: string, rid: string) => {
    if (!requireAuth({ action: 'like this reply' })) return
    setComments(prev =>
      prev.map(c =>
        c.id === cid
          ? {
              ...c,
              replies: c.replies.map(r =>
                r.id === rid ? { ...r, liked: !r.liked, likes: r.liked ? r.likes - 1 : r.likes + 1 } : r
              ),
            }
          : c
      )
    )
  }

  const toggleReplies = (cid: string) => {
    setComments(prev => prev.map(c => (c.id === cid ? { ...c, repliesExpanded: !c.repliesExpanded } : c)))
  }

  const startEdit = (cid: string) => {
    setComments(prev =>
      prev.map(c => (c.id === cid ? { ...c, editing: true, editText: c.text } : c))
    )
    setMenuOpen(null)
  }

  const saveEdit = (cid: string) => {
    setComments(prev =>
      prev.map(c => {
        if (c.id !== cid) return c
        const trimmed = c.editText.trim()
        if (!trimmed) return c
        return { ...c, text: trimmed, editing: false }
      })
    )
  }

  const cancelEdit = (cid: string) => {
    setComments(prev => prev.map(c => (c.id === cid ? { ...c, editing: false, editText: '' } : c)))
  }

  const deleteComment = (cid: string) => {
    setComments(prev => prev.filter(c => c.id !== cid))
    setDeleteConfirm(null)
  }

  const deleteReply = (cid: string, rid: string) => {
    setComments(prev =>
      prev.map(c => (c.id === cid ? { ...c, replies: c.replies.filter(r => r.id !== rid) } : c))
    )
    setDeleteConfirm(null)
  }

  const openReport = (_type: 'comment' | 'reply', _targetId: string) => {
    setReportReason(reportReasons[0])
    setReportSubmitted(false)
    setReportOpen(true)
    setMenuOpen(null)
  }

  const submitReport = () => {
    setReportSubmitted(true)
    setTimeout(() => {
      setReportOpen(false)
      setReportSubmitted(false)
    }, 1200)
  }

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(key)
      setTimeout(() => setCopiedId(null), 1500)
    } catch {
      setCopiedId(null)
    }
  }

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (replyingTo) submitReply(replyingTo)
      else submitComment()
    }
  }

  if (pageLoading) {
    return (
      <div className="h-full flex">
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-4">
            <Skeleton className="h-10 w-40 rounded" />
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col min-h-screen bg-[var(--ds-bg)]">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-2 md:px-6 py-4 md:py-6 space-y-3 md:space-y-4">

          {/* Video context */}
          <div className="bg-[var(--ds-surface)] rounded-xl md:rounded-2xl p-2 md:p-3 border border-[var(--ds-border)] flex gap-2 md:gap-3">
            <img src={video.thumbnail} alt="" className="w-16 md:w-20 aspect-[9/16] object-cover rounded-lg flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 md:gap-2 mb-0.5">
                <Avatar src={video.creator.avatar} size={20} alt={video.creator.name} />
                <span className="text-xs md:text-xs font-semibold truncate">@{video.creator.username}</span>
                {video.creator.verified && <BadgeCheckIcon />}
              </div>
              <p className="text-xs md:text-sm line-clamp-2">{video.caption}</p>
              <p className="text-[10px] md:text-xs text-[var(--ds-text-muted)] mt-0.5">{video.views.toLocaleString()} views</p>
            </div>
            <button
              onClick={() => navigate(`/watch/${video.id}`)}
              className="self-center px-2 md:px-3 py-1 rounded-full bg-[var(--ds-surface)] hover:bg-[var(--ds-surface-elevated)] text-[10px] md:text-xs font-medium transition flex-shrink-0"
            >
              Open
            </button>
          </div>

          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 md:gap-3">
            <span className="text-xs md:text-sm text-[var(--ds-text-secondary)]">{comments.length} threads</span>
            <div className="flex items-center gap-1 bg-[var(--ds-surface)] rounded-full p-1 border border-[var(--ds-border)] overflow-x-auto">
              {(['relevant', 'newest', 'likes'] as const).map(s => (
                <button
                  key={s}
                  onClick={() => setSort(s)}
                  className={`px-2 md:px-3 py-1 rounded-full text-[10px] md:text-xs font-medium capitalize transition whitespace-nowrap ${sort === s ? 'bg-[var(--ds-accent)] text-[var(--ds-text-inverse)]' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)]'}`}
                >
                  {s === 'relevant' ? 'Relevant' : s === 'newest' ? 'Newest' : 'Liked'}
                </button>
              ))}
            </div>
          </div>

          {/* Composer */}
          <div className="bg-[var(--ds-surface)] rounded-xl md:rounded-2xl p-3 md:p-4 border border-[var(--ds-border)]">
            {replyingTo && (
              <div className="flex items-center justify-between mb-2 px-2 md:px-3 py-1 rounded-lg bg-[var(--ds-accent)]/10 text-xs">
                <span className="text-[var(--ds-accent)] text-[10px] md:text-xs">
                  Replying to @{comments.find(c => c.id === replyingTo)?.user.username}
                </span>
                <button onClick={() => { setReplyingTo(null); setReplyText(''); setReplyError('') }} className="text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)]">
                  <FormCloseIcon size="sm" />
                </button>
              </div>
            )}
            <div className="flex gap-2 md:gap-3">
              <Avatar src={me.avatar} size={32} alt={me.name} className="flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <textarea
                  ref={textareaRef}
                  value={replyingTo ? replyText : composerText}
                  onChange={e => {
                    if (replyingTo) {
                      setReplyText(e.target.value)
                      if (replyError) setReplyError('')
                    } else {
                      setComposerText(e.target.value)
                      if (composerError) setComposerError('')
                    }
                  }}
                  onKeyDown={handleComposerKeyDown}
                  placeholder={replyingTo ? 'Write a reply...' : 'Add a comment...'}
                  maxLength={MAX_CHARS}
                  rows={2}
                  className="w-full h-10 md:h-12 bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-lg md:rounded-xl px-3 py-2 text-xs md:text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#F23868]"
                />
                <div className="flex items-center justify-between mt-2 gap-2">
                  <span className="text-[9px] md:text-xs text-[var(--ds-text-muted)]">
                    {(replyingTo ? replyText : composerText).length}/{MAX_CHARS}
                  </span>
                  <div className="flex items-center gap-1 md:gap-2">
                    {(replyingTo ? replyText : composerText).trim() && (
                      <button
                        onClick={() => {
                          if (replyingTo) { setReplyText(''); setReplyError('') }
                          else { setComposerText(''); setComposerError('') }
                        }}
                        className="text-[9px] md:text-xs text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] px-2 py-1"
                      >
                        Cancel
                      </button>
                    )}
                    <Button
                      onClick={() => (replyingTo ? submitReply(replyingTo) : submitComment())}
                      disabled={!(replyingTo ? replyText.trim() : composerText.trim())}
                      className="px-3 py-1.5 text-[10px] md:text-xs h-auto"
                    >
                      <FormSendIcon size="sm" /> {replyingTo ? 'Reply' : 'Post'}
                    </Button>
                  </div>
                </div>
                {(replyingTo ? replyError : composerError) && (
                  <p className="text-[9px] md:text-xs text-[var(--ds-error)] mt-1">{replyingTo ? replyError : composerError}</p>
                )}
              </div>
            </div>
          </div>

          {/* Comment list */}
          {sorted.length === 0 ? (
            <EmptyState
              title="No comments yet"
              desc="Be the first to share your thoughts on this video."
              action={<Button onClick={() => textareaRef.current?.focus()}>Write a comment</Button>}
            />
          ) : (
            <div className="space-y-2 md:space-y-3">
              {sorted.map(c => (
                <div key={c.id} className="space-y-2">
                  <div className="flex gap-2 md:gap-3">
                    <Link to={`/profile/${c.user.id}`} className="shrink-0">
                      <Avatar src={c.user.avatar} size={32} alt={c.user.name} />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Link to={`/profile/${c.user.id}`} className="text-xs md:text-sm font-semibold hover:text-[var(--ds-accent)] transition">
                          {c.user.name}
                        </Link>
                        {c.user.verified && <BadgeCheckIcon />}
                        <span className="text-[9px] md:text-xs text-[var(--ds-text-muted)]">@{c.user.username}</span>
                        <span className="text-[9px] md:text-xs text-[var(--ds-text-muted)]">· {c.createdAt}</span>
                      </div>

                      {c.editing ? (
                        <div className="mt-1 space-y-1.5">
                          <textarea
                            value={c.editText}
                            onChange={e => setComments(prev => prev.map(x => x.id === c.id ? { ...x, editText: e.target.value } : x))}
                            maxLength={MAX_CHARS}
                            rows={2}
                            className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-lg md:rounded-xl px-3 py-2 text-xs md:text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#F23868]"
                          />
                          <div className="flex gap-1.5">
                            <Button onClick={() => saveEdit(c.id)} className="px-3 py-1 text-[10px] md:text-xs">Save</Button>
                            <Button variant="secondary" onClick={() => cancelEdit(c.id)} className="px-3 py-1 text-[10px] md:text-xs">Cancel</Button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs md:text-sm text-[var(--ds-text-primary)] mt-1 leading-relaxed whitespace-pre-wrap">{c.text}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 md:gap-4 mt-1.5 text-[9px] md:text-xs text-[var(--ds-text-muted)]">
                        <button
                          onClick={() => toggleCommentLike(c.id)}
                          className={`flex items-center gap-1 hover:text-[var(--ds-text-primary)] transition ${c.liked ? 'text-[#F23868]' : ''}`}
                        >
                          <LikeIcon size="xs" className={c.liked ? 'fill-[#F23868] text-[#F23868]' : 'text-[#FF8FAB]'} />
                          <span className="tabular-nums text-[9px] md:text-xs">{c.likes}</span>
                        </button>
                        <button
                          onClick={() => { setReplyingTo(c.id); setReplyText(''); setReplyError(''); setTimeout(() => textareaRef.current?.focus(), 0) }}
                          className="flex items-center gap-1 hover:text-[var(--ds-text-primary)] transition"
                        >
                          <FormReplyIcon size="xs" /> Reply
                        </button>
                        {c.replies.length > 0 && (
                          <button
                            onClick={() => toggleReplies(c.id)}
                            className="flex items-center gap-1 hover:text-white transition text-[#25F4EE]"
                          >
                            {c.repliesExpanded ? <ChevronUpIcon size="xs" /> : <ChevronDownIcon size="xs" />}
                            {c.repliesExpanded ? 'Hide' : `${c.replies.length}`}
                          </button>
                        )}
                        <div className="relative ml-auto">
                          <button
                            onClick={e => { e.stopPropagation(); setMenuOpen(menuOpen === c.id ? null : c.id) }}
                            className="p-1 rounded-full hover:bg-[var(--ds-surface-elevated)] transition"
                            aria-label="More options"
                          >
                            <MoreIcon size="xs" />
                          </button>
                          {menuOpen === c.id && (
                            <div className="absolute right-0 top-7 bg-[var(--ds-surface-elevated)] rounded-lg md:rounded-xl shadow-lg py-1 z-30 w-40 border border-[var(--ds-border)]">
                              {c.user.id === me.id ? (
                                <>
                                  <button
                                    onClick={() => startEdit(c.id)}
                                    className="w-full flex items-center gap-2 text-left px-3 py-2 text-xs md:text-sm hover:bg-[var(--ds-surface)]"
                                  >
                                    <FormEditIcon size="xs" /> Edit
                                  </button>
                                  <button
                                    onClick={() => { setDeleteConfirm({ type: 'comment', id: c.id }); setMenuOpen(null) }}
                                    className="w-full flex items-center gap-2 text-left px-3 py-2 text-xs md:text-sm hover:bg-[var(--ds-surface)] text-[var(--ds-error)]"
                                  >
                                    <FormDeleteIcon size="xs" /> Delete
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    onClick={() => openReport('comment', c.id)}
                                    className="w-full flex items-center gap-2 text-left px-3 py-2 text-xs md:text-sm hover:bg-[var(--ds-surface)] text-[var(--ds-error)]"
                                  >
                                    <FormFlagIcon size="xs" /> Report
                                  </button>
                                  <button
                                    onClick={() => { copyText(c.text, c.id); setMenuOpen(null) }}
                                    className="w-full flex items-center gap-2 text-left px-3 py-2 text-xs md:text-sm hover:bg-[var(--ds-surface)]"
                                  >
                                    <FormCopyIcon size="xs" /> {copiedId === c.id ? 'Copied!' : 'Copy'}
                                  </button>
                                  <Link
                                    to={`/profile/${c.user.id}`}
                                    onClick={() => setMenuOpen(null)}
                                    className="w-full flex items-center gap-2 text-left px-3 py-2 text-xs md:text-sm hover:bg-[var(--ds-surface)]"
                                  >
                                    <CommentIcon size="xs" /> Profile
                                  </Link>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Replies */}
                      {c.repliesExpanded && c.replies.length > 0 && (
                        <div className="mt-2 md:mt-3 ml-1 md:ml-2 pl-2 md:pl-3 border-l-2 space-y-2" style={{borderColor:'rgba(242,56,104,0.35)'}}>
                          {c.replies.map(r => (
                            <div key={r.id} className="flex gap-1.5 md:gap-2">
                              <Link to={`/profile/${r.user.id}`} className="shrink-0">
                                <Avatar src={r.user.avatar} size={24} alt={r.user.name} />
                              </Link>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1 flex-wrap">
                                  <Link to={`/profile/${r.user.id}`} className="text-[9px] md:text-xs font-semibold hover:text-[var(--ds-accent)] transition">
                                    {r.user.name}
                                  </Link>
                                  {r.user.verified && <BadgeCheckIcon small />}
                                  <span className="text-[8px] md:text-[9px] text-[var(--ds-text-muted)]">@{r.user.username}</span>
                                  <span className="text-[8px] md:text-[9px] text-[var(--ds-text-muted)]">· {r.createdAt}</span>
                                </div>
                                <p className="text-[9px] md:text-xs text-[var(--ds-text-primary)] mt-0.5 leading-relaxed whitespace-pre-wrap">{r.text}</p>
                                <div className="flex items-center gap-2 mt-0.5 text-[8px] md:text-[9px] text-[var(--ds-text-muted)]">
                                  <button
                                    onClick={() => toggleReplyLike(c.id, r.id)}
                                    className={`flex items-center gap-0.5 hover:text-[var(--ds-text-primary)] transition ${r.liked ? 'text-[#F23868]' : ''}`}
                                  >
                                    <LikeIcon size="xs" className={r.liked ? 'fill-[#F23868] text-[#F23868]' : 'text-[#FF8FAB]'} />
                                    <span className="tabular-nums text-[8px] md:text-[9px]">{r.likes}</span>
                                  </button>
                                  <button
                                    onClick={() => { setReplyingTo(c.id); setReplyText(`@${r.user.username} `); setReplyError(''); setTimeout(() => textareaRef.current?.focus(), 0) }}
                                    className="flex items-center gap-0.5 hover:text-[var(--ds-text-primary)] transition"
                                  >
                                    <FormReplyIcon size="xs" /> Reply
                                  </button>
                                  {r.user.id === me.id && (
                                    <button
                                      onClick={() => setDeleteConfirm({ type: 'reply', id: r.id, parentId: c.id })}
                                      className="flex items-center gap-0.5 hover:text-[var(--ds-error)] transition"
                                    >
                                      <FormDeleteIcon size="xs" />
                                    </button>
                                  )}
                                  {r.user.id !== me.id && (
                                    <button
                                      onClick={() => openReport('reply', r.id)}
                                      className="flex items-center gap-0.5 hover:text-[var(--ds-error)] transition"
                                    >
                                      <FormFlagIcon size="xs" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Report modal */}
      <Dialog open={reportOpen} onClose={() => { setReportOpen(false); setReportSubmitted(false) }} title="Report comment">
        {reportSubmitted ? (
          <div className="text-center py-4">
            <div className="text-3xl mb-2">?</div>
            <p className="text-sm">Report submitted (demo). Moderation queue updated.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-[var(--ds-text-muted)]">Select a reason for reporting this comment.</p>
            {reportReasons.map(r => (
              <label key={r} className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="radio" name="reason" value={r} checked={reportReason === r} onChange={() => setReportReason(r)} />
                {r}
              </label>
            ))}
            <textarea placeholder="Additional details (optional)" className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm" rows={3} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setReportOpen(false)}>Cancel</Button>
              <Button onClick={submitReport}>Submit report</Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Delete confirmation */}
      <Dialog
        open={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        title="Delete comment?"
      >
        <p className="text-sm text-[var(--ds-text-secondary)] mb-4">This action cannot be undone in the prototype.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              if (!deleteConfirm) return
              if (deleteConfirm.type === 'comment') deleteComment(deleteConfirm.id)
              else if (deleteConfirm.parentId) deleteReply(deleteConfirm.parentId, deleteConfirm.id)
            }}
          >
            Delete
          </Button>
        </div>
      </Dialog>
    </div>
  )
}

function BadgeCheckIcon({ small = false }: { small?: boolean }) {
  return (
    <svg
      width={small ? 12 : 14}
      height={small ? 12 : 14}
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--ds-accent-2)"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}