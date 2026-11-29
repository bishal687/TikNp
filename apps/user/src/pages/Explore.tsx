import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SocialEmptyState, SocialPage } from '../components/social-ui'
import {
    FormCloseIcon,
    FormSearchIcon,
    FriendsIcon,
    HashtagIcon,
    TrendingIcon,
} from '../components/icons'
import { api } from '../services/api'
import { useRequireAuth } from '../hooks/useRequireAuth'
import {
    DiscoverVideoCard,
    formatDiscoverCount,
} from '../components/discover/DiscoverVideoCard'
import { DiscoveryCreatorCard } from '../components/discover/DiscoveryCreatorCard'
import {
    DISCOVERY_EMPTY_ARTWORK,
    getDiscoveryErrorMessage,
    mergeUniqueVideos,
    normalizeDiscoveryPostPage,
    normalizeExploreOverview,
    type DiscoveryPagination,
    type ExploreOverview,
} from '../components/discover/discovery-data'
import { liveApi } from '../features/live/api/liveApi'
import type { LiveSession } from '../features/live/types/live.types'
import { searchMusicTracks, type MusicTrack } from '../features/create/music-api'
import { MusicIcon } from '../components/icons'

type ExploreSort = 'trending' | 'views' | 'likes' | 'newest'
type MediaFilter = 'all' | 'video' | 'image'

function SectionTitle({ id, icon, title, count }: { id: string; icon: ReactNode; title: string; count: number }) {
    return (
        <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id={id} className="flex min-w-0 items-center gap-2 text-base font-bold tracking-[-0.02em] text-[var(--ds-text-primary)] md:text-lg">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[#FF8FAB]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.2), rgba(179,136,255,0.14))', border:'1px solid rgba(242,56,104,0.3)', boxShadow:'0 0 16px rgba(242,56,104,0.15)'}}>
                    {icon}
                </span>
                <span className="truncate">{title}</span>
            </h2>
            <span className="shrink-0 rounded-full px-3 py-1 text-[11px] font-bold tabular-nums" style={{border:'1px solid rgba(242,56,104,0.3)', background:'rgba(242,56,104,0.1)', color:'#FF8FAB'}}>
                {count}
            </span>
        </div>
    )
}

function ExploreSkeleton() {
    return (
        <div className="space-y-7 px-4 pb-10 md:px-6" aria-label="Loading Explore" aria-busy="true">
            <div className="h-24 animate-pulse rounded-2xl motion-reduce:animate-none" style={{background:'linear-gradient(120deg, rgba(21,24,36,0.8), rgba(242,56,104,0.08) 50%, rgba(21,24,36,0.8))', border:'1px solid rgba(255,255,255,0.06)', backgroundSize:'200% 100%'}} />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {Array.from({ length: 10 }, (_, index) => (
                    <div key={index} className="aspect-[9/16] animate-pulse rounded-xl motion-reduce:animate-none" style={{background:'linear-gradient(160deg, rgba(21,24,36,0.85), rgba(12,14,22,0.9))', border:'1px solid rgba(255,255,255,0.05)'}} />
                ))}
            </div>
        </div>
    )
}

export default function Explore() {
    const navigate = useNavigate()
    const { requireAuth } = useRequireAuth()
    const [query, setQuery] = useState('')
    const [sort, setSort] = useState<ExploreSort>('trending')
    const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all')
    const [overview, setOverview] = useState<ExploreOverview | null>(null)
    const [videos, setVideos] = useState<ExploreOverview['trendingPosts']>([])
    const [pagination, setPagination] = useState<DiscoveryPagination>({ nextCursor: null, hasMore: false })
    const [loading, setLoading] = useState(true)
    const [loadingMore, setLoadingMore] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [paginationError, setPaginationError] = useState<string | null>(null)
    const [reloadKey, setReloadKey] = useState(0)
    const [liveSessions, setLiveSessions] = useState<LiveSession[]>([])
    const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([])
    const requestGenerationRef = useRef(0)

    useEffect(() => {
        let cancelled = false
        void liveApi.listSessions({ status: 'live', limit: 12 })
            .then(res => { if (!cancelled) setLiveSessions(Array.isArray(res) ? res : (res?.items ?? [])) })
            .catch(() => { if (!cancelled) setLiveSessions([]) })
        return () => { cancelled = true }
    }, [reloadKey])

    useEffect(() => {
        let cancelled = false
        void searchMusicTracks('', 12)
            .then(res => { if (!cancelled) setMusicTracks(res?.items ?? []) })
            .catch(() => { if (!cancelled) setMusicTracks([]) })
        return () => { cancelled = true }
    }, [])

    useEffect(() => {
        let active = true
        requestGenerationRef.current += 1
        setLoading(true)
        setError(null)
        setPaginationError(null)
        setOverview(null)
        setVideos([])
        setPagination({ nextCursor: null, hasMore: false })

        void Promise.allSettled([
            api.get<unknown>('/explore'),
            api.get<unknown>('/explore/trending?limit=20'),
        ]).then(([overviewResult, trendingResult]) => {
            if (!active) return
            if (overviewResult.status === 'rejected') {
                setError(getDiscoveryErrorMessage(overviewResult.reason, 'Explore could not be loaded. Please try again.'))
                return
            }

            const nextOverview = normalizeExploreOverview(overviewResult.value)
            setOverview(nextOverview)
            setVideos(nextOverview.trendingPosts)
            if (trendingResult.status === 'fulfilled') {
                const page = normalizeDiscoveryPostPage(trendingResult.value)
                setVideos(page.items)
                setPagination(page.pagination)
            } else {
                setPaginationError('More trending videos could not be loaded. You can still explore the available posts.')
            }
        }).finally(() => {
            if (active) setLoading(false)
        })

        return () => { active = false }
    }, [reloadKey])

    const loadMore = useCallback(async () => {
        if (loadingMore || !pagination.hasMore || !pagination.nextCursor) return
        setLoadingMore(true)
        setPaginationError(null)
        const generation = requestGenerationRef.current
        try {
            const params = new URLSearchParams({ limit: '20', cursor: pagination.nextCursor })
            const response = await api.get<unknown>(`/explore/trending?${params.toString()}`)
            if (generation !== requestGenerationRef.current) return
            const page = normalizeDiscoveryPostPage(response)
            setVideos(current => mergeUniqueVideos(current, page.items))
            setPagination(page.pagination)
        } catch (loadError) {
            if (generation === requestGenerationRef.current) {
                setPaginationError(getDiscoveryErrorMessage(loadError, 'More videos could not be loaded.'))
            }
        } finally {
            if (generation === requestGenerationRef.current) setLoadingMore(false)
        }
    }, [loadingMore, pagination])

    const searchTerm = query.trim().toLowerCase()
    const filteredVideos = useMemo(() => {
        const result = videos.filter(video => {
            if (mediaFilter !== 'all' && !video.media.some(media => media.type.includes(mediaFilter))) return false
            if (!searchTerm) return true
            return `${video.caption ?? ''} ${video.creator.username} ${video.creator.displayName ?? ''}`
                .toLowerCase()
                .includes(searchTerm)
        })
        if (sort === 'views') return [...result].sort((left, right) => right.viewsCount - left.viewsCount)
        if (sort === 'likes') return [...result].sort((left, right) => right.likesCount - left.likesCount)
        if (sort === 'newest') {
            return [...result].sort((left, right) => {
                const leftTime = new Date(left.publishedAt ?? left.createdAt ?? 0).getTime() || 0
                const rightTime = new Date(right.publishedAt ?? right.createdAt ?? 0).getTime() || 0
                return rightTime - leftTime
            })
        }
        return result
    }, [mediaFilter, searchTerm, sort, videos])

    const filteredCreators = useMemo(() => {
        const creators = overview?.popularCreators ?? []
        if (!searchTerm) return creators
        return creators.filter(creator => `${creator.name ?? ''} ${creator.username}`.toLowerCase().includes(searchTerm))
    }, [overview, searchTerm])

    const filteredHashtags = useMemo(() => {
        const hashtags = overview?.trendingHashtags ?? []
        if (!searchTerm) return hashtags
        return hashtags.filter(hashtag => hashtag.name.toLowerCase().includes(searchTerm))
    }, [overview, searchTerm])

    const hasResults = filteredVideos.length > 0 || filteredCreators.length > 0 || filteredHashtags.length > 0
    const filtersActive = sort !== 'trending' || mediaFilter !== 'all' || query.trim().length > 0

    const submitSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        const value = query.trim()
        if (!value) return
        const destination = `/search?q=${encodeURIComponent(value)}`
        if (!requireAuth({ action: 'search TikNP', returnTo: destination, onSuccess: () => navigate(destination) })) return
        navigate(destination)
    }

    const clearFilters = () => {
        setQuery('')
        setSort('trending')
        setMediaFilter('all')
    }

    return (
        <SocialPage className="overflow-x-clip pb-28 md:pb-10">
            <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-72" style={{background:'radial-gradient(ellipse at 50% 0%, rgba(242,56,104,0.12), transparent 65%), radial-gradient(ellipse at 85% 10%, rgba(179,136,255,0.07), transparent 55%)'}} aria-hidden="true" />
            <div className="px-4 pt-4 md:px-6 md:pt-6">
                <div className="space-y-4 rounded-3xl p-4 md:p-5" style={{border:'1px solid rgba(255,255,255,0.08)', background:'linear-gradient(160deg, rgba(21,24,36,0.75), rgba(12,14,22,0.85))', backdropFilter:'blur(16px)', boxShadow:'0 8px 30px rgba(0,0,0,0.3), 0 0 40px rgba(242,56,104,0.05)'}}>
                <form onSubmit={submitSearch} className="min-w-0" role="search">
                    <div className="flex min-w-0 items-center gap-2">
                        <div className="relative min-w-0 flex-1">
                            <FormSearchIcon size="base" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" aria-hidden="true" />
                            <input
                                type="search"
                                value={query}
                                onChange={event => setQuery(event.target.value)}
                                placeholder="Search Explore"
                                aria-label="Search Explore"
                                autoComplete="off"
                                className="h-12 w-full min-w-0 rounded-full pl-10 pr-10 text-base text-white outline-none transition-all duration-[var(--ds-motion-fast)] placeholder:text-white/35 md:text-sm"
                                style={{background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.12)', backdropFilter:'blur(10px)'}}
                            />
                            {query ? (
                                <button
                                    type="button"
                                    onClick={() => setQuery('')}
                                    aria-label="Clear Explore search"
                                    className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-[var(--ds-text-muted)] hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                                >
                                    <FormCloseIcon size="sm" aria-hidden="true" />
                                </button>
                            ) : null}
                        </div>
                        <button
                            type="submit"
                            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-sm font-black text-white transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                            style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 6px 20px rgba(242,56,104,0.45), inset 0 1px 0 rgba(255,255,255,0.22)'}}
                        >
                            <FormSearchIcon size="sm" aria-hidden="true" />
                            <span className="hidden sm:inline">Search</span>
                        </button>
                    </div>
                    <p className="mt-2 hidden text-xs text-[var(--ds-text-muted)] sm:block">Filter loaded posts as you type, or press Enter to search all of TikNP.</p>
                </form>

                <div className="flex flex-wrap items-center gap-2">
                    <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl px-3 sm:flex-none" style={{border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', backdropFilter:'blur(10px)'}}>
                        <span className="shrink-0 text-xs font-bold" style={{color:'#FF8FAB'}}>Sort</span>
                        <select
                            value={sort}
                            onChange={event => setSort(event.target.value as ExploreSort)}
                            aria-label="Sort Explore posts"
                            className="h-11 min-w-0 flex-1 bg-transparent text-sm font-semibold text-[var(--ds-text-primary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] sm:w-36"
                        >
                            <option value="trending">Trending</option>
                            <option value="views">Most viewed</option>
                            <option value="likes">Most liked</option>
                            <option value="newest">Newest</option>
                        </select>
                    </label>
                    <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl px-3 sm:flex-none" style={{border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.05)', backdropFilter:'blur(10px)'}}>
                        <span className="shrink-0 text-xs font-bold" style={{color:'#FF8FAB'}}>Media</span>
                        <select
                            value={mediaFilter}
                            onChange={event => setMediaFilter(event.target.value as MediaFilter)}
                            aria-label="Filter Explore media"
                            className="h-11 min-w-0 flex-1 bg-transparent text-sm font-semibold text-[var(--ds-text-primary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] sm:w-32"
                        >
                            <option value="all">All media</option>
                            <option value="video">Videos</option>
                            <option value="image">Photos</option>
                        </select>
                    </label>
                    {filtersActive ? (
                        <button
                            type="button"
                            onClick={clearFilters}
                            className="min-h-11 rounded-xl px-3 text-xs font-bold text-white/70 transition-all duration-[var(--ds-motion-fast)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                            style={{border:'1px solid rgba(255,255,255,0.12)', background:'rgba(255,255,255,0.05)'}}
                        >
                            Clear filters
                        </button>
                    ) : null}
                </div>

                {paginationError && !loading ? (
                    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm" style={{border:'1px solid rgba(245,158,11,0.3)', background:'rgba(245,158,11,0.08)', color:'#FCD34D', backdropFilter:'blur(10px)'}}>
                        <span>{paginationError}</span>
                        <button
                            type="button"
                            onClick={() => pagination.nextCursor ? void loadMore() : setReloadKey(value => value + 1)}
                            className="min-h-11 rounded-md px-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                        >
                            Retry
                        </button>
                    </div>
                ) : null}
                </div>
            </div>

            {loading ? <ExploreSkeleton /> : error ? (
                <SocialEmptyState
                    artwork={DISCOVERY_EMPTY_ARTWORK}
                    title="Explore is unavailable"
                    description={error}
                    action={(
                        <button
                            type="button"
                            onClick={() => setReloadKey(value => value + 1)}
                            className="min-h-11 rounded-xl px-5 text-sm font-black text-white transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                            style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 4px 16px rgba(242,56,104,0.4)'}}
                        >
                            Try again
                        </button>
                    )}
                />
            ) : (
                <div className="space-y-8 px-4 pb-8 md:px-6">
                    {!hasResults ? (
                        <SocialEmptyState
                            artwork={DISCOVERY_EMPTY_ARTWORK}
                            title="Nothing found in Explore"
                            description="Try a different keyword or clear the media and sort filters."
                            action={filtersActive ? (
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="min-h-11 rounded-xl px-5 text-sm font-black text-white transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                                    style={{border:'1px solid rgba(255,255,255,0.15)', background:'rgba(255,255,255,0.06)'}}
                                >
                                    Clear filters
                                </button>
                            ) : undefined}
                        />
                    ) : null}

                    {liveSessions.length > 0 ? (
                        <section aria-labelledby="explore-live-heading">
                            <SectionTitle id="explore-live-heading" icon={<span className="inline-block h-2.5 w-2.5 rounded-full" style={{background:'#F23868', boxShadow:'0 0 10px #F23868'}} aria-hidden="true" />} title="Live now" count={liveSessions.length} />
                            <div className="flex gap-3 overflow-x-auto pb-3 snap-x snap-mandatory lv-scroll">
                                {liveSessions.map(session => (
                                    <button
                                        key={session.id}
                                        type="button"
                                        onClick={() => navigate(`/live/${session.id}`)}
                                        className="group relative w-[62vw] max-w-[240px] shrink-0 snap-start overflow-hidden rounded-2xl text-left transition-all duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                                        style={{boxShadow:'0 0 0 1px rgba(242,56,104,0.4), 0 6px 24px rgba(242,56,104,0.15)'}}
                                    >
                                        <div className="relative aspect-[4/3] overflow-hidden bg-[#0a0714]">
                                            {session.thumbnailUrl ? (
                                                <img src={session.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                                            ) : (
                                                <div className="grid h-full w-full place-items-center" style={{background:'radial-gradient(circle at 50% 30%, rgba(242,56,104,0.25), transparent 65%), #0a0714'}}>
                                                    <span className="text-3xl font-black tracking-tight" style={{background:'linear-gradient(135deg,#F23868,#B388FF)', WebkitBackgroundClip:'text', backgroundClip:'text', color:'transparent'}}>LIVE</span>
                                                </div>
                                            )}
                                            <div className="absolute inset-0" style={{background:'linear-gradient(to top, rgba(5,7,13,0.9), transparent 55%)'}} />
                                            <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white" style={{background:'linear-gradient(135deg,#F23868,#C2185B)', boxShadow:'0 0 14px rgba(242,56,104,0.6)'}}>
                                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> LIVE
                                            </span>
                                            <span className="absolute right-2 top-2 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm" style={{background:'rgba(5,7,13,0.6)'}}>
                                                {formatDiscoverCount(session.viewerCount ?? 0)} watching
                                            </span>
                                            <div className="absolute inset-x-2 bottom-2">
                                                <p className="truncate text-sm font-black text-white">{session.title}</p>
                                                <p className="mt-0.5 truncate text-[11px] font-semibold text-white/60">
                                                    {session.creator?.displayName || session.creator?.username || 'Creator'}{session.category ? ` · ${session.category}` : ''}
                                                </p>
                                            </div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </section>
                    ) : null}

                    {musicTracks.length > 0 ? (
                        <section aria-labelledby="explore-sounds-heading">
                            <SectionTitle id="explore-sounds-heading" icon={<MusicIcon size="lg" color="accent" aria-hidden="true" />} title="Trending sounds" count={musicTracks.length} />
                            <div className="flex gap-3 overflow-x-auto pb-3 snap-x snap-mandatory lv-scroll">
                                {musicTracks.map(track => (
                                    <div
                                        key={track.id}
                                        className="group flex w-[240px] max-w-[75vw] shrink-0 snap-start items-center gap-3 rounded-2xl p-3 backdrop-blur-md transition-all duration-300 hover:-translate-y-1"
                                        style={{border:'1px solid rgba(255,255,255,0.09)', background:'linear-gradient(160deg, rgba(21,24,36,0.8), rgba(12,14,22,0.9))', boxShadow:'0 6px 24px rgba(0,0,0,0.35)'}}
                                    >
                                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.25), rgba(179,136,255,0.18))', border:'1px solid rgba(242,56,104,0.3)'}}>
                                            <MusicIcon size="lg" className="text-[#FF8FAB]" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-bold text-white">{track.title}</p>
                                            <p className="truncate text-[11px] font-semibold text-white/50">{track.artist}</p>
                                            <p className="mt-0.5 truncate text-[10px] font-medium" style={{color:'#25F4EE'}}>{track.mood}</p>
                                        </div>
                                        <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold text-white/60" style={{background:'rgba(255,255,255,0.06)'}}>{Math.floor(track.duration / 60)}:{String(Math.floor(track.duration % 60)).padStart(2, '0')}</span>
                                    </div>
                                ))}
                            </div>
                        </section>
                    ) : null}

                    <button
                        type="button"
                        onClick={() => navigate('/live/start')}
                        className="group relative flex w-full items-center justify-between gap-4 overflow-hidden rounded-2xl p-4 text-left transition-all duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                        style={{background:'linear-gradient(120deg, rgba(242,56,104,0.22), rgba(179,136,255,0.16) 55%, rgba(37,244,238,0.1))', border:'1px solid rgba(242,56,104,0.4)', boxShadow:'0 8px 32px rgba(242,56,104,0.18), inset 0 1px 0 rgba(255,255,255,0.12)'}}
                    >
                        <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full" style={{background:'radial-gradient(circle, rgba(242,56,104,0.3), transparent 70%)'}} aria-hidden="true" />
                        <div className="min-w-0">
                            <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#FF8FAB]">Creator studio</p>
                            <p className="mt-0.5 text-base font-black text-white">Go LIVE and connect with your audience</p>
                            <p className="mt-1 text-xs font-semibold text-white/55">Start streaming in seconds — chat, guests, gifts and battles included.</p>
                        </div>
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white transition-transform duration-300 group-hover:scale-110" style={{background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 20px rgba(242,56,104,0.6)'}}>
                            <span className="ml-0.5 text-lg font-black">→</span>
                        </span>
                    </button>

                    {filteredCreators.length > 0 ? (
                        <section aria-labelledby="explore-creators-heading">
                            <SectionTitle id="explore-creators-heading" icon={<FriendsIcon size="lg" color="accent" aria-hidden="true" />} title={searchTerm ? 'Matching creators' : 'Popular creators'} count={filteredCreators.length} />
                            <div className="flex gap-3 overflow-x-auto pb-3 snap-x snap-mandatory lv-scroll">
                                {filteredCreators.map(creator => <DiscoveryCreatorCard key={creator.id} creator={creator} className="w-[78vw] max-w-[320px] shrink-0 snap-start sm:w-[300px]" />)}
                            </div>
                        </section>
                    ) : null}

                    {filteredHashtags.length > 0 ? (
                        <section aria-labelledby="explore-hashtags-heading">
                            <SectionTitle id="explore-hashtags-heading" icon={<HashtagIcon size="lg" color="accent" aria-hidden="true" />} title={searchTerm ? 'Matching hashtags' : 'Trending hashtags'} count={filteredHashtags.length} />
                            <div className="flex flex-wrap gap-2">
                                {filteredHashtags.map(hashtag => (
                                    <Link
                                        key={hashtag.name}
                                        to={`/hashtag/${encodeURIComponent(hashtag.name)}`}
                                        className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                                        style={{border:'1px solid rgba(242,56,104,0.35)', background:'rgba(242,56,104,0.1)', boxShadow:'0 0 14px rgba(242,56,104,0.12)'}}
                                    >
                                        <span className="truncate">#{hashtag.name}</span>
                                        <span className="shrink-0 text-[11px] font-medium tabular-nums text-[var(--ds-text-muted)]">{formatDiscoverCount(hashtag.usageCount)}</span>
                                    </Link>
                                ))}
                            </div>
                        </section>
                    ) : null}

                    {filteredVideos.length > 0 ? (
                        <section aria-labelledby="explore-videos-heading">
                            <SectionTitle id="explore-videos-heading" icon={<TrendingIcon size="lg" color="accent" aria-hidden="true" />} title={searchTerm ? 'Matching posts' : sort === 'trending' ? 'Trending posts' : 'Explore posts'} count={filteredVideos.length} />
                            <div className="grid min-w-0 grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
                                {filteredVideos.map(video => (
                                    <div key={video.id} className="min-w-0">
                                        <DiscoverVideoCard video={video} onOpen={() => navigate(`/watch/${video.id}`)} />
                                    </div>
                                ))}
                            </div>
                            {pagination.hasMore ? (
                                <div className="flex justify-center pt-6">
                                    <button
                                        type="button"
                                        onClick={() => void loadMore()}
                                        disabled={loadingMore || !pagination.nextCursor}
                                        className="min-h-11 rounded-xl px-6 text-sm font-black text-white transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:cursor-not-allowed disabled:opacity-50"
                                        style={{border:'1px solid rgba(242,56,104,0.4)', background:'linear-gradient(135deg, rgba(242,56,104,0.2), rgba(179,136,255,0.14))', boxShadow:'0 4px 18px rgba(242,56,104,0.2)'}}
                                    >
                                        {loadingMore ? 'Loading more…' : pagination.nextCursor ? 'Load more posts' : 'More posts unavailable'}
                                    </button>
                                </div>
                            ) : null}
                        </section>
                    ) : null}
                </div>
            )}
        </SocialPage>
    )
}
