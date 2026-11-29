import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import clsx from 'clsx'
import { SocialEmptyState, SocialHeader, SocialPage, SocialTabs } from '../components/social-ui'
import {
    FormClockIcon,
    FormCloseIcon,
    FormSearchIcon,
    HashtagIcon,
    MusicIcon,
    PlayIcon,
    RefreshIcon,
    TrendingIcon,
} from '../components/icons'
import { api } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { useRequireAuth } from '../hooks/useRequireAuth'
import { parseFollowState } from '../lib/follow-state'
import { searchMusicTracks, type MusicTrack } from '../features/create/music-api'
import { formatSoundDuration, queueSoundForCreate } from '../features/create/music-selection'
import { DiscoveryCreatorAvatar, DiscoveryCreatorCard } from '../components/discover/DiscoveryCreatorCard'
import {
    DISCOVERY_EMPTY_ARTWORK,
    getDiscoveryErrorMessage,
    isUnauthorizedError,
    normalizeHashtagList,
    normalizeSearchResults,
    normalizeStringList,
    type DiscoveryCreator,
    type DiscoveryHashtag,
    type SearchPost,
    type SearchResults,
} from '../components/discover/discovery-data'
import { formatDiscoverCount, formatPublishedAge } from '../components/discover/DiscoverVideoCard'

type SearchTab = 'Top' | 'Users' | 'Videos' | 'Hashtags' | 'Sounds'

type Suggestion = {
    id: string
    value: string
    label: string
    type: 'search' | 'user'
}

const RECENT_SEARCHES_KEY = 'tiknp_recent'
const SOUND_ARTWORK = '/assets/redesign/sound-cover-aurora-v1.png'
const SEARCH_TABS: ReadonlyArray<{ id: string; label: string }> = [
    { id: 'Top', label: 'Top' },
    { id: 'Users', label: 'Users' },
    { id: 'Videos', label: 'Videos' },
    { id: 'Hashtags', label: 'Hashtags' },
    { id: 'Sounds', label: 'Sounds' },
]
const EMPTY_RESULTS: SearchResults = { users: [], posts: [], hashtags: [] }

function readRecentSearches(): string[] {
    try {
        const value = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) ?? '[]')
        return Array.isArray(value)
            ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, 8)
            : []
    } catch {
        return []
    }
}

function responsePayload(response: unknown): Record<string, unknown> | null {
    if (response === null || typeof response !== 'object') return null
    const record = response as Record<string, unknown>
    if (record.data !== null && typeof record.data === 'object') return record.data as Record<string, unknown>
    return record
}

function ResultSection({ title, count, icon, action, children }: { title: string; count: number; icon: ReactNode; action?: ReactNode; children: ReactNode }) {
    return (
        <section className="min-w-0" aria-label={title}>
            <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="flex min-w-0 items-center gap-2 text-base font-bold tracking-[-0.02em] text-[var(--ds-text-primary)] md:text-lg">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[#FF8FAB]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.2), rgba(179,136,255,0.14))', border:'1px solid rgba(242,56,104,0.3)', boxShadow:'0 0 14px rgba(242,56,104,0.15)'}}>{icon}</span>
                    <span className="truncate">{title}</span>
                    <span className="text-xs font-semibold tabular-nums text-[var(--ds-text-muted)]">{count}</span>
                </h2>
                {action}
            </div>
            {children}
        </section>
    )
}

function RecentSearches({ recent, onSelect, onRemove, onClear }: { recent: string[]; onSelect: (value: string) => void; onRemove: (value: string) => void; onClear: () => void }) {
    if (recent.length === 0) return null
    return (
        <section className="rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] p-4" aria-labelledby="recent-searches-heading">
            <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="recent-searches-heading" className="flex items-center gap-2 text-sm font-bold text-[var(--ds-text-primary)]">
                    <FormClockIcon size="sm" color="secondary" aria-hidden="true" /> Recent searches
                </h2>
                <button type="button" onClick={onClear} className="min-h-11 rounded-lg px-2 text-xs font-semibold text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Clear</button>
            </div>
            <div className="flex flex-wrap gap-2">
                {recent.map(value => (
                    <div key={value} className="inline-flex max-w-full items-center rounded-full border border-[var(--ds-border)] bg-[var(--ds-bg)] pl-3 pr-1">
                        <button type="button" onClick={() => onSelect(value)} className="min-h-11 min-w-0 truncate rounded-l-full text-xs font-medium text-[var(--ds-text-secondary)] hover:text-[var(--ds-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">{value}</button>
                        <button type="button" onClick={() => onRemove(value)} aria-label={`Remove ${value} from recent searches`} className="ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                            <FormCloseIcon size="xs" aria-hidden="true" />
                        </button>
                    </div>
                ))}
            </div>
        </section>
    )
}

function SearchSkeleton() {
    return (
        <div className="space-y-3 px-4 md:px-6" aria-label="Loading search results" aria-busy="true">
            {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="flex items-center gap-3 rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] p-4">
                    <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-[var(--ds-bg-hover)] motion-reduce:animate-none" />
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="h-4 w-1/3 animate-pulse rounded bg-[var(--ds-bg-hover)] motion-reduce:animate-none" />
                        <div className="h-3 w-2/3 animate-pulse rounded bg-[var(--ds-bg-hover)] motion-reduce:animate-none" />
                    </div>
                </div>
            ))}
        </div>
    )
}

function PostResultRow({ post, query }: { post: SearchPost; query: string }) {
    const age = formatPublishedAge(post.publishedAt)
    return (
        <Link
            to={`/watch/${encodeURIComponent(post.id)}`}
            className="flex min-w-0 items-center gap-3 rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] p-3.5 transition-colors hover:border-[rgba(242,56,104,0.4)] hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] sm:p-4"
        >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]">
                <PlayIcon size="lg" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
                <span className="line-clamp-2 block text-sm font-semibold leading-snug text-[var(--ds-text-primary)]">{post.caption || 'Open video post'}</span>
                <span className="mt-1 block text-xs text-[var(--ds-text-muted)]">Video post{age ? ` · ${age}` : ''}</span>
            </span>
            <span className="sr-only">Search result for {query}</span>
        </Link>
    )
}

function HashtagResultRow({ hashtag }: { hashtag: DiscoveryHashtag }) {
    return (
        <Link
            to={`/hashtag/${encodeURIComponent(hashtag.name)}`}
            className="flex min-w-0 items-center gap-3 rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] p-3.5 transition-colors hover:border-[rgba(242,56,104,0.4)] hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] sm:p-4"
        >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--ds-accent-muted)] text-xl font-bold text-[var(--ds-accent)]">#</span>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-[var(--ds-text-primary)]">{hashtag.tag}</span>
                <span className="mt-1 block text-xs text-[var(--ds-text-muted)]">{formatDiscoverCount(hashtag.usageCount)} posts</span>
            </span>
        </Link>
    )
}

function SoundResultRow({ track, onUse }: { track: MusicTrack; onUse: (track: MusicTrack) => void }) {
    return (
        <article className="rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] p-3.5 shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] sm:p-4">
            <div className="flex min-w-0 items-center gap-3">
                <Link to={`/sound/${encodeURIComponent(track.id)}`} aria-label={`Open sound ${track.title}`} className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                    <img src={SOUND_ARTWORK} alt="" className="h-12 w-12 rounded-xl bg-[#0e0a1a] object-cover sm:h-14 sm:w-14" />
                </Link>
                <div className="min-w-0 flex-1">
                    <Link to={`/sound/${encodeURIComponent(track.id)}`} className="block truncate rounded-sm text-sm font-bold text-[var(--ds-text-primary)] hover:text-[var(--ds-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">{track.title}</Link>
                    <p className="mt-1 truncate text-xs text-[var(--ds-text-muted)]">{track.artist} · {formatSoundDuration(track.duration)}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--ds-text-muted)]">{track.mood} · {track.license}</p>
                </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
                <Link to={`/sound/${encodeURIComponent(track.id)}`} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg)] px-4 text-xs font-semibold text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Details & preview</Link>
                <button type="button" onClick={() => onUse(track)} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[var(--ds-text-primary)] px-4 text-xs font-bold text-[var(--ds-bg)] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg-surface)]">
                    <MusicIcon size="sm" aria-hidden="true" /> Use sound
                </button>
            </div>
        </article>
    )
}

function TabEmptyState({ tab }: { tab: SearchTab }) {
    const labels: Record<SearchTab, [string, string]> = {
        Top: ['No results found', 'Try a different name, caption, hashtag, or sound title.'],
        Users: ['No creators found', 'Try a different name or username.'],
        Videos: ['No video posts found', 'Video search matches post captions. Try different keywords.'],
        Hashtags: ['No hashtags found', 'Try a different tag.'],
        Sounds: ['No sounds found', 'Try a different track title or artist.'],
    }
    return (
        <SocialEmptyState
            artwork={tab === 'Sounds' ? '/assets/redesign/empty-sound-wave-v1.png' : DISCOVERY_EMPTY_ARTWORK}
            title={labels[tab][0]}
            description={labels[tab][1]}
            compact
        />
    )
}

export default function Search() {
    const navigate = useNavigate()
    const location = useLocation()
    const [searchParams, setSearchParams] = useSearchParams()
    const { isAuthenticated, isLoading: authLoading, user: currentUser } = useAuth()
    const { openAuthModal } = useAuthModal()
    const { requireAuth } = useRequireAuth()
    const initialQuery = searchParams.get('q') ?? ''
    const [query, setQuery] = useState(initialQuery)
    const [submittedQuery, setSubmittedQuery] = useState(initialQuery)
    const [tab, setTab] = useState<SearchTab>('Top')
    const [recent, setRecent] = useState<string[]>(readRecentSearches)
    const [results, setResults] = useState<SearchResults>(EMPTY_RESULTS)
    const [sounds, setSounds] = useState<MusicTrack[]>([])
    const [trendingHashtags, setTrendingHashtags] = useState<DiscoveryHashtag[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [soundError, setSoundError] = useState<string | null>(null)
    const [soundNotice, setSoundNotice] = useState<string | null>(null)
    const [requiresLogin, setRequiresLogin] = useState(false)
    const [reloadKey, setReloadKey] = useState(0)
    const [dropdownOpen, setDropdownOpen] = useState(false)
    const [suggestions, setSuggestions] = useState<string[]>([])
    const [suggestionsLoading, setSuggestionsLoading] = useState(false)
    const [highlightIndex, setHighlightIndex] = useState(-1)
    const inputRef = useRef<HTMLInputElement>(null)
    const searchBoxRef = useRef<HTMLDivElement>(null)
    const returnTo = `${location.pathname}${location.search}`

    useEffect(() => {
        const value = (searchParams.get('q') ?? '').trim()
        setQuery(value)
        setSubmittedQuery(value)
        setTab('Top')
        setDropdownOpen(false)
        setHighlightIndex(-1)
    }, [searchParams])

    const saveRecent = useCallback((value: string) => {
        const normalized = value.trim()
        if (!normalized) return
        setRecent(current => {
            const next = [normalized, ...current.filter(item => item !== normalized)].slice(0, 8)
            try { localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next)) } catch { }
            return next
        })
    }, [])

    const runQuery = useCallback((value: string) => {
        const normalized = value.trim()
        if (!normalized) return
        setQuery(normalized)
        setSubmittedQuery(normalized)
        setDropdownOpen(false)
        setHighlightIndex(-1)
        saveRecent(normalized)
        setSearchParams({ q: normalized }, { replace: true })
    }, [saveRecent, setSearchParams])

    const submit = (value: string) => {
        const normalized = value.trim()
        if (!normalized) return
        const destination = `/search?q=${encodeURIComponent(normalized)}`
        if (!requireAuth({ action: 'search TikNP', returnTo: destination, onSuccess: () => runQuery(normalized) })) return
        runQuery(normalized)
    }

    const clearInput = useCallback(() => {
        setQuery('')
        setSubmittedQuery('')
        setDropdownOpen(false)
        setHighlightIndex(-1)
        setSearchParams({}, { replace: true })
        inputRef.current?.focus()
    }, [setSearchParams])

    const removeRecent = (value: string) => {
        setRecent(current => {
            const next = current.filter(item => item !== value)
            try { localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next)) } catch { }
            return next
        })
    }

    const clearRecent = () => {
        setRecent([])
        try { localStorage.removeItem(RECENT_SEARCHES_KEY) } catch { }
    }

    useEffect(() => {
        const handleOutside = (event: MouseEvent) => {
            if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) setDropdownOpen(false)
        }
        document.addEventListener('mousedown', handleOutside)
        return () => document.removeEventListener('mousedown', handleOutside)
    }, [])

    useEffect(() => {
        if (!isAuthenticated || !dropdownOpen || !query.trim()) {
            setSuggestions([])
            setSuggestionsLoading(false)
            return
        }
        let active = true
        setSuggestionsLoading(true)
        const timeout = window.setTimeout(() => {
            const params = new URLSearchParams({ q: query.trim(), limit: '6' })
            void api.get<unknown>(`/search/suggestions?${params.toString()}`)
                .then(response => {
                    if (active) setSuggestions(normalizeStringList(response))
                })
                .catch(() => {
                    if (active) setSuggestions([])
                })
                .finally(() => {
                    if (active) setSuggestionsLoading(false)
                })
        }, 250)
        return () => {
            active = false
            window.clearTimeout(timeout)
        }
    }, [dropdownOpen, isAuthenticated, query])

    const suggestionOptions = useMemo<Suggestion[]>(() => {
        const value = query.trim()
        if (!value) return []
        return [
            { id: 'search', value, label: `Search “${value}”`, type: 'search' },
            ...suggestions.map(username => ({ id: `user-${username}`, value: username, label: `@${username}`, type: 'user' as const })),
        ]
    }, [query, suggestions])

    const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown' && suggestionOptions.length > 0) {
            event.preventDefault()
            setDropdownOpen(true)
            setHighlightIndex(index => Math.min(index + 1, suggestionOptions.length - 1))
            return
        }
        if (event.key === 'ArrowUp' && suggestionOptions.length > 0) {
            event.preventDefault()
            setDropdownOpen(true)
            setHighlightIndex(index => Math.max(index - 1, 0))
            return
        }
        if (event.key === 'Enter') {
            event.preventDefault()
            const selected = dropdownOpen && highlightIndex >= 0 ? suggestionOptions[highlightIndex] : null
            submit(selected?.value ?? query)
            return
        }
        if (event.key === 'Escape') {
            setDropdownOpen(false)
            setHighlightIndex(-1)
        }
    }

    useEffect(() => {
        if (authLoading || !isAuthenticated) return
        let active = true
        setLoading(true)
        setError(null)
        setSoundError(null)
        setSoundNotice(null)
        setRequiresLogin(false)

        if (!submittedQuery) {
            setResults(EMPTY_RESULTS)
            setSounds([])
            void api.get<unknown>('/search/trending?limit=10')
                .then(response => {
                    if (active) setTrendingHashtags(normalizeHashtagList(response))
                })
                .catch(loadError => {
                    if (!active) return
                    if (isUnauthorizedError(loadError)) setRequiresLogin(true)
                    else setError(getDiscoveryErrorMessage(loadError, 'Trending searches could not be loaded.'))
                })
                .finally(() => {
                    if (active) setLoading(false)
                })
            return () => { active = false }
        }

        setTrendingHashtags([])
        void Promise.allSettled([
            api.get<unknown>(`/search?q=${encodeURIComponent(submittedQuery)}&limit=20`),
            searchMusicTracks(submittedQuery, 8),
        ]).then(async ([searchResult, soundResult]) => {
            if (!active) return
            if (searchResult.status === 'rejected') {
                setResults(EMPTY_RESULTS)
                setSounds([])
                if (isUnauthorizedError(searchResult.reason)) setRequiresLogin(true)
                else setError(getDiscoveryErrorMessage(searchResult.reason, 'Search could not be completed. Please try again.'))
                return
            }

            const nextResults = normalizeSearchResults(searchResult.value)
            setResults(nextResults)
            if (soundResult.status === 'fulfilled') {
                setSounds(soundResult.value.items)
                if (soundResult.value.items.length === 0 && soundResult.value.warning) setSoundError(soundResult.value.warning)
            } else {
                setSounds([])
                setSoundError(getDiscoveryErrorMessage(soundResult.reason, 'Sounds could not be loaded. You can still browse the other results.'))
            }

            const usersWithStatuses = await Promise.all(nextResults.users.map(async (creator): Promise<DiscoveryCreator> => {
                if (currentUser && (currentUser.id === creator.id || currentUser.username === creator.username)) {
                    return { ...creator, isFollowing: false, isRequested: false }
                }
                try {
                    const response = await api.get<unknown>(`/users/${encodeURIComponent(creator.id)}/follow-status`)
                    const followState = parseFollowState(responsePayload(response))
                    return {
                        ...creator,
                        isFollowing: followState === 'following',
                        isRequested: followState === 'requested',
                    }
                } catch {
                    return creator
                }
            }))
            if (active) setResults(current => ({ ...current, users: usersWithStatuses }))
        }).catch(loadError => {
            if (active) setError(getDiscoveryErrorMessage(loadError, 'Search could not be completed. Please try again.'))
        }).finally(() => {
            if (active) setLoading(false)
        })

        return () => { active = false }
    }, [authLoading, currentUser, isAuthenticated, reloadKey, submittedQuery])

    const useSound = (track: MusicTrack) => {
        const startCreate = () => {
            if (!queueSoundForCreate(track)) {
                setSoundNotice('This browser could not pass the sound to Create. Allow site storage and try again.')
                return
            }
            setSoundNotice('Sound added. Opening Create…')
            navigate('/create')
        }
        if (!requireAuth({ action: 'use this sound', returnTo, onSuccess: startCreate })) return
        startCreate()
    }

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        submit(query)
    }

    const showAll = (nextTab: SearchTab) => setTab(nextTab)
    const hasResults = results.users.length > 0 || results.posts.length > 0 || results.hashtags.length > 0 || sounds.length > 0

    const login = () => openAuthModal('login', { message: 'Log in to search creators, videos, hashtags, and sounds.' }, returnTo)
    const loginAndSearch = () => {
        const value = submittedQuery || query
        if (!requireAuth({ action: 'search TikNP', returnTo, onSuccess: () => { if (value.trim()) runQuery(value) } })) return
    }

    return (
        <SocialPage className="overflow-x-clip pb-28 md:pb-10">
            <SocialHeader
                title="Search"
                subtitle="Creators, posts, hashtags & sounds"
                right={isAuthenticated ? (
                    <button
                        type="button"
                        onClick={() => setReloadKey(value => value + 1)}
                        disabled={loading}
                        aria-label="Refresh Search"
                        className="grid h-11 w-11 place-items-center rounded-full text-[var(--ds-text-primary)] transition-colors hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:opacity-50"
                    >
                        <RefreshIcon size="lg" className={loading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" />
                    </button>
                ) : undefined}
            />

            <div className="space-y-4 px-4 pt-4 md:px-6 md:pt-6">
                <form onSubmit={handleSubmit} role="search" className="min-w-0">
                    <div ref={searchBoxRef} className="relative min-w-0">
                        <div className="flex min-w-0 items-center gap-2">
                            <div className="relative min-w-0 flex-1">
                                <FormSearchIcon size="base" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" aria-hidden="true" />
                                <input
                                    ref={inputRef}
                                    type="search"
                                    value={query}
                                    onChange={event => {
                                        setQuery(event.target.value)
                                        setDropdownOpen(true)
                                        setHighlightIndex(-1)
                                    }}
                                    onFocus={() => setDropdownOpen(true)}
                                    onKeyDown={handleSearchKeyDown}
                                    placeholder="Search TikNP"
                                    aria-label="Search TikNP"
                                    autoComplete="off"
                                    role="combobox"
                                    aria-autocomplete="list"
                                    aria-expanded={dropdownOpen && suggestionOptions.length > 0}
                                    aria-controls="search-suggestions"
                                    aria-activedescendant={dropdownOpen && highlightIndex >= 0 ? `search-suggestion-${highlightIndex}` : undefined}
                                    className="h-12 w-full min-w-0 rounded-full border border-[var(--ds-border)] bg-[var(--ds-input)] pl-10 pr-10 text-base text-[var(--ds-text-primary)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--ds-text-muted)] focus:border-[var(--ds-border-focus)] focus:shadow-[0_0_0_3px_var(--ds-focus-ring)] [&::-webkit-search-cancel-button]:hidden md:text-sm"
                                />
                                {query ? (
                                    <button type="button" onClick={clearInput} aria-label="Clear search" className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                                        <FormCloseIcon size="sm" aria-hidden="true" />
                                    </button>
                                ) : null}
                            </div>
                            <button type="submit" aria-label="Submit search" className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--ds-text-primary)] px-4 text-sm font-bold text-[var(--ds-bg)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg)]">
                                <FormSearchIcon size="sm" aria-hidden="true" />
                                <span className="hidden sm:inline">Search</span>
                            </button>
                        </div>

                        {dropdownOpen && suggestionOptions.length > 0 ? (
                            <div id="search-suggestions" role="listbox" aria-label="Search suggestions" className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-elevated)] shadow-[var(--ds-elevation-4),var(--ds-highlight-medium)]">
                                {suggestionOptions.map((suggestion, index) => (
                                    <button
                                        key={suggestion.id}
                                        id={`search-suggestion-${index}`}
                                        type="button"
                                        role="option"
                                        aria-selected={highlightIndex === index}
                                        tabIndex={-1}
                                        onMouseDown={event => event.preventDefault()}
                                        onMouseEnter={() => setHighlightIndex(index)}
                                        onClick={() => submit(suggestion.value)}
                                        className={clsx('flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)]', highlightIndex === index ? 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]' : 'text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)]')}
                                    >
                                        {suggestion.type === 'user' ? <DiscoveryCreatorAvatar creator={{ id: suggestion.id, username: suggestion.value, name: null, avatarUrl: null, isVerified: false, followersCount: 0, isFollowing: false, isRequested: false }} size={28} /> : <FormSearchIcon size="sm" color="secondary" aria-hidden="true" />}
                                        <span className="min-w-0 flex-1 truncate">{suggestion.label}</span>
                                        {suggestionsLoading && index === 0 ? <span className="text-[11px] text-[var(--ds-text-muted)]">Finding suggestions…</span> : null}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                    </div>
                </form>

                <RecentSearches recent={recent} onSelect={submit} onRemove={removeRecent} onClear={clearRecent} />
                {soundNotice ? <p className="text-center text-xs text-[var(--ds-text-muted)]" role="status">{soundNotice}</p> : null}

                {authLoading ? <SearchSkeleton /> : !isAuthenticated ? (
                    <SocialEmptyState
                        artwork={DISCOVERY_EMPTY_ARTWORK}
                        title="Log in to search"
                        description="Search creators, video captions, hashtags, and the sound catalog with your TikNP account."
                        action={(
                            <button type="button" onClick={submittedQuery || query ? loginAndSearch : login} className="min-h-11 rounded-xl bg-[var(--ds-text-primary)] px-6 text-sm font-bold text-[var(--ds-bg)] hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg)]">
                                Log in{submittedQuery || query ? ' and search' : ''}
                            </button>
                        )}
                    />
                ) : requiresLogin ? (
                    <SocialEmptyState
                        artwork={DISCOVERY_EMPTY_ARTWORK}
                        title="Your session needs attention"
                        description="Log in again to search TikNP. Your recent searches are still saved on this device."
                        action={<button type="button" onClick={login} className="min-h-11 rounded-xl bg-[var(--ds-text-primary)] px-6 text-sm font-bold text-[var(--ds-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Log in</button>}
                    />
                ) : loading ? <SearchSkeleton /> : !submittedQuery ? (
                    <div className="space-y-6">
                        {error ? (
                            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ds-error)]/30 bg-[var(--ds-error-muted)] px-4 py-3 text-sm text-[var(--ds-error)]">
                                <span>{error}</span>
                                <button type="button" onClick={() => setReloadKey(value => value + 1)} className="min-h-11 rounded-md px-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Retry</button>
                            </div>
                        ) : null}
                        {trendingHashtags.length > 0 ? (
                            <ResultSection title="Trending hashtags" count={trendingHashtags.length} icon={<TrendingIcon size="lg" color="accent" aria-hidden="true" />}>
                                <div className="flex flex-wrap gap-2">
                                    {trendingHashtags.map(hashtag => (
                                        <button key={hashtag.name} type="button" onClick={() => submit(hashtag.name)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-4 text-sm font-semibold text-[var(--ds-text-primary)] hover:border-[var(--ds-border-accent)] hover:text-[var(--ds-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                                            <HashtagIcon size="sm" color="accent" aria-hidden="true" /> {hashtag.tag}
                                            <span className="text-[11px] font-medium tabular-nums text-[var(--ds-text-muted)]">{formatDiscoverCount(hashtag.usageCount)}</span>
                                        </button>
                                    ))}
                                </div>
                            </ResultSection>
                        ) : null}
                        {!error && trendingHashtags.length === 0 && recent.length === 0 ? (
                            <SocialEmptyState artwork={DISCOVERY_EMPTY_ARTWORK} title="What do you want to find?" description="Search for a creator, a phrase in a video caption, a hashtag, or a sound." compact />
                        ) : null}
                    </div>
                ) : error ? (
                    <SocialEmptyState
                        artwork={DISCOVERY_EMPTY_ARTWORK}
                        title="Search is unavailable"
                        description={error}
                        action={<button type="button" onClick={() => setReloadKey(value => value + 1)} className="min-h-11 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-5 text-sm font-semibold text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Try again</button>}
                    />
                ) : (
                    <div className="space-y-7">
                        <div className="flex flex-wrap items-end justify-between gap-2">
                            <div className="min-w-0">
                                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ds-text-muted)]">Search results</p>
                                <h2 className="mt-1 break-words text-lg font-bold tracking-[-0.025em] text-[var(--ds-text-primary)]">“{submittedQuery}”</h2>
                            </div>
                            <p className="text-xs text-[var(--ds-text-muted)]" aria-live="polite">{hasResults ? 'Showing the best available matches' : 'No matches yet'}</p>
                        </div>

                        <SocialTabs tabs={SEARCH_TABS} active={tab} onChange={value => setTab(value as SearchTab)} label="Search result types" />

                        <div role="tabpanel" aria-label={`${tab} search results`} className="min-w-0 space-y-7">
                            {tab === 'Top' ? (
                                <>
                                    {results.users.length > 0 ? (
                                        <ResultSection title="Creators" count={results.users.length} icon={<TrendingIcon size="lg" color="accent" aria-hidden="true" />} action={<button type="button" onClick={() => showAll('Users')} className="min-h-11 rounded-lg px-2 text-xs font-semibold text-[var(--ds-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">See all</button>}>
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{results.users.slice(0, 4).map(creator => <DiscoveryCreatorCard key={creator.id} creator={creator} />)}</div>
                                        </ResultSection>
                                    ) : null}
                                    {results.hashtags.length > 0 ? (
                                        <ResultSection title="Hashtags" count={results.hashtags.length} icon={<HashtagIcon size="lg" color="accent" aria-hidden="true" />} action={<button type="button" onClick={() => showAll('Hashtags')} className="min-h-11 rounded-lg px-2 text-xs font-semibold text-[var(--ds-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">See all</button>}>
                                            <div className="grid gap-3 sm:grid-cols-2">{results.hashtags.slice(0, 6).map(hashtag => <HashtagResultRow key={hashtag.name} hashtag={hashtag} />)}</div>
                                        </ResultSection>
                                    ) : null}
                                    {results.posts.length > 0 ? (
                                        <ResultSection title="Video posts" count={results.posts.length} icon={<PlayIcon size="lg" color="accent" aria-hidden="true" />} action={<button type="button" onClick={() => showAll('Videos')} className="min-h-11 rounded-lg px-2 text-xs font-semibold text-[var(--ds-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">See all</button>}>
                                            <div className="grid gap-3 sm:grid-cols-2">{results.posts.slice(0, 6).map(post => <PostResultRow key={post.id} post={post} query={submittedQuery} />)}</div>
                                        </ResultSection>
                                    ) : null}
                                    {sounds.length > 0 ? (
                                        <ResultSection title="Sounds" count={sounds.length} icon={<MusicIcon size="lg" color="accent" aria-hidden="true" />} action={<button type="button" onClick={() => showAll('Sounds')} className="min-h-11 rounded-lg px-2 text-xs font-semibold text-[var(--ds-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">See all</button>}>
                                            <div className="grid gap-3 sm:grid-cols-2">{sounds.slice(0, 3).map(track => <SoundResultRow key={track.id} track={track} onUse={useSound} />)}</div>
                                        </ResultSection>
                                    ) : soundError ? (
                                        <div role="alert" className="rounded-xl border border-[var(--ds-warning)]/30 bg-[var(--ds-warning-muted)] px-4 py-3 text-sm text-[var(--ds-warning)]">{soundError}</div>
                                    ) : null}
                                </>
                            ) : null}

                            {tab === 'Users' ? (
                                results.users.length > 0 ? <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{results.users.map(creator => <DiscoveryCreatorCard key={creator.id} creator={creator} />)}</div> : <TabEmptyState tab={tab} />
                            ) : null}
                            {tab === 'Videos' ? (
                                results.posts.length > 0 ? <div className="grid gap-3 sm:grid-cols-2">{results.posts.map(post => <PostResultRow key={post.id} post={post} query={submittedQuery} />)}</div> : <TabEmptyState tab={tab} />
                            ) : null}
                            {tab === 'Hashtags' ? (
                                results.hashtags.length > 0 ? <div className="grid gap-3 sm:grid-cols-2">{results.hashtags.map(hashtag => <HashtagResultRow key={hashtag.name} hashtag={hashtag} />)}</div> : <TabEmptyState tab={tab} />
                            ) : null}
                            {tab === 'Sounds' ? (
                                sounds.length > 0 ? <div className="grid gap-3 sm:grid-cols-2">{sounds.map(track => <SoundResultRow key={track.id} track={track} onUse={useSound} />)}</div>
                                    : soundError ? (
                                        <SocialEmptyState artwork="/assets/redesign/empty-sound-wave-v1.png" title="Sounds are unavailable" description={soundError} compact action={<button type="button" onClick={() => setReloadKey(value => value + 1)} className="min-h-11 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-5 text-sm font-semibold text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Try again</button>} />
                                    ) : <TabEmptyState tab={tab} />
                            ) : null}

                            {tab === 'Top' && !hasResults && !soundError ? <TabEmptyState tab={tab} /> : null}
                        </div>
                    </div>
                )}
            </div>
        </SocialPage>
    )
}
