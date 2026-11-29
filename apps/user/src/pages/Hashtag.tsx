import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import clsx from 'clsx'
import { SocialEmptyState, SocialHeader, SocialPage, SocialTabs } from '../components/social-ui'
import { BackIcon, HashtagIcon, RefreshIcon, TrendingIcon } from '../components/icons'
import { api } from '../services/api'
import { DiscoverVideoCard, formatDiscoverCount } from '../components/discover/DiscoverVideoCard'
import {
    DISCOVERY_EMPTY_ARTWORK,
    getDiscoveryErrorMessage,
    mergeUniqueVideos,
    normalizeDiscoveryPostPage,
    normalizeHashtagDetail,
    type DiscoveryPostPage,
    type HashtagDetailData,
    type HashtagSummary,
    type RelatedHashtag,
} from '../components/discover/discovery-data'

type HashtagTab = 'recent' | 'popular'

const EMPTY_PAGE: DiscoveryPostPage = { items: [], pagination: { nextCursor: null, hasMore: false } }
const HASHTAG_TABS: ReadonlyArray<{ id: string; label: string }> = [
    { id: 'recent', label: 'Recent' },
    { id: 'popular', label: 'Popular' },
]

function HashtagSkeleton() {
    return (
        <div className="space-y-5 px-4 py-5 md:px-6" aria-label="Loading hashtag" aria-busy="true">
            <div className="h-36 animate-pulse rounded-3xl bg-[var(--ds-bg-surface)] motion-reduce:animate-none" />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {Array.from({ length: 10 }, (_, index) => (
                    <div key={index} className="aspect-[9/16] animate-pulse rounded-xl bg-[var(--ds-bg-surface)] motion-reduce:animate-none" />
                ))}
            </div>
        </div>
    )
}

function HashtagSummaryCard({ hashtag }: { hashtag: HashtagSummary }) {
    const count = hashtag.postCount || hashtag.usageCount
    return (
        <section className="border-b border-[var(--ds-border)] px-4 py-5 md:px-6 md:py-7" aria-labelledby="hashtag-summary-title">
            <div className="relative overflow-hidden rounded-3xl border p-5 md:p-7" style={{borderColor:'rgba(242,56,104,0.3)', background:'linear-gradient(120deg, rgba(242,56,104,0.16), rgba(179,136,255,0.1) 55%, rgba(10,8,18,0.85))', boxShadow:'0 10px 40px rgba(242,56,104,0.15), inset 0 1px 0 rgba(255,255,255,0.08)'}}>
                <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full" style={{background:'radial-gradient(circle, rgba(242,56,104,0.25), transparent 70%)'}} aria-hidden="true" />
                <div className="relative flex min-w-0 items-start gap-4">
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-3xl font-black md:h-16 md:w-16" style={{background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 24px rgba(242,56,104,0.5), inset 0 1px 0 rgba(255,255,255,0.25)'}}>#</span>
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 id="hashtag-summary-title" className="min-w-0 break-words text-2xl font-extrabold tracking-[-0.035em] text-[var(--ds-text-primary)] md:text-3xl">{hashtag.displayName}</h2>
                            {hashtag.isTrending ? (
                                <span className="inline-flex min-h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold text-white" style={{background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 12px rgba(242,56,104,0.4)'}}>
                                    <TrendingIcon size="sm" color="inherit" aria-hidden="true" /> Trending
                                </span>
                            ) : null}
                        </div>
                        <p className="mt-2 text-sm text-[var(--ds-text-secondary)]">Discover recent and popular posts from the TikNP community.</p>
                        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
                            <span className="rounded-full border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-3 py-1.5 tabular-nums text-[var(--ds-text-primary)]">{formatDiscoverCount(count)} posts</span>
                            <span className="rounded-full border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-3 py-1.5 text-[var(--ds-text-secondary)]">Recent & popular</span>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}

export default function Hashtag() {
    const { tag } = useParams()
    const navigate = useNavigate()
    const [tab, setTab] = useState<HashtagTab>('recent')
    const [detail, setDetail] = useState<HashtagDetailData | null>(null)
    const [recentPage, setRecentPage] = useState<DiscoveryPostPage>(EMPTY_PAGE)
    const [popularPage, setPopularPage] = useState<DiscoveryPostPage>(EMPTY_PAGE)
    const [relatedHashtags, setRelatedHashtags] = useState<RelatedHashtag[]>([])
    const [loading, setLoading] = useState(true)
    const [loadingMore, setLoadingMore] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [repairError, setRepairError] = useState<string | null>(null)
    const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
    const [reloadKey, setReloadKey] = useState(0)
    const currentTagRef = useRef(tag)
    currentTagRef.current = tag
    const displayName = tag?.replace(/^#+/, '') || 'hashtag'

    useEffect(() => {
        if (!tag) {
            setLoading(false)
            setError('This hashtag link is incomplete.')
            return
        }

        let active = true
        const encodedTag = encodeURIComponent(tag)
        setLoading(true)
        setLoadingMore(false)
        setError(null)
        setRepairError(null)
        setLoadMoreError(null)
        setDetail(null)
        setRecentPage(EMPTY_PAGE)
        setPopularPage(EMPTY_PAGE)
        setRelatedHashtags([])

        void api.get<unknown>(`/hashtags/${encodedTag}`)
            .then(async response => {
                const nextDetail = normalizeHashtagDetail(response)
                if (!active) return
                if (!nextDetail) {
                    setError('The hashtag response was incomplete. Please try again.')
                    return
                }

                setDetail(nextDetail)
                setRecentPage(nextDetail.recentPosts)
                setPopularPage(nextDetail.popularPosts)
                setRelatedHashtags(nextDetail.relatedHashtags)

                const repairs = await Promise.all((['recent', 'popular'] as const).map(async tabName => {
                    const initialPage = tabName === 'recent' ? nextDetail.recentPosts : nextDetail.popularPosts
                    if (!initialPage.pagination.hasMore || initialPage.pagination.nextCursor) {
                        return { tab: tabName, page: initialPage, error: null as string | null }
                    }
                    try {
                        const pageResponse = await api.get<unknown>(`/hashtags/${encodedTag}/posts/${tabName}?limit=20`)
                        const repairedPage = normalizeDiscoveryPostPage(pageResponse)
                        if (repairedPage.pagination.hasMore && !repairedPage.pagination.nextCursor) {
                            return {
                                tab: tabName,
                                page: { ...repairedPage, pagination: { nextCursor: null, hasMore: false } },
                                error: `More ${tabName} posts could not be paged right now.`,
                            }
                        }
                        return { tab: tabName, page: repairedPage, error: null as string | null }
                    } catch {
                        return {
                            tab: tabName,
                            page: { ...initialPage, pagination: { nextCursor: null, hasMore: false } },
                            error: `More ${tabName} posts could not be loaded right now.`,
                        }
                    }
                }))

                if (!active) return
                const messages: string[] = []
                for (const repair of repairs) {
                    if (repair.tab === 'recent') setRecentPage(repair.page)
                    else setPopularPage(repair.page)
                    if (repair.error) messages.push(repair.error)
                }
                setRepairError(messages.length > 0 ? messages.join(' ') : null)
            })
            .catch(loadError => {
                if (active) setError(getDiscoveryErrorMessage(loadError, 'This hashtag could not be loaded. Please try again.'))
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => { active = false }
    }, [reloadKey, tag])

    const activePage = tab === 'recent' ? recentPage : popularPage

    const loadMore = async () => {
        const requestTag = tag
        if (!requestTag || loadingMore || !activePage.pagination.hasMore || !activePage.pagination.nextCursor) return
        setLoadingMore(true)
        setLoadMoreError(null)
        try {
            const params = new URLSearchParams({ limit: '20', cursor: activePage.pagination.nextCursor })
            const response = await api.get<unknown>(`/hashtags/${encodeURIComponent(requestTag)}/posts/${tab}?${params.toString()}`)
            const page = normalizeDiscoveryPostPage(response)
            if (currentTagRef.current !== requestTag) return
            if (tab === 'recent') {
                setRecentPage(current => ({ items: mergeUniqueVideos(current.items, page.items), pagination: page.pagination }))
            } else {
                setPopularPage(current => ({ items: mergeUniqueVideos(current.items, page.items), pagination: page.pagination }))
            }
        } catch (loadError) {
            if (currentTagRef.current === requestTag) {
                setLoadMoreError(getDiscoveryErrorMessage(loadError, 'More posts could not be loaded.'))
            }
        } finally {
            if (currentTagRef.current === requestTag) setLoadingMore(false)
        }
    }

    const retry = () => setReloadKey(value => value + 1)

    return (
        <SocialPage className="overflow-x-clip pb-28 md:pb-10">
            <SocialHeader
                title="Hashtag"
                subtitle={`#${displayName}`}
                left={(
                    <Link to="/explore" aria-label="Back to Explore" className="grid h-11 w-11 place-items-center rounded-full text-[var(--ds-text-primary)] transition-colors hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                        <BackIcon size="lg" aria-hidden="true" />
                    </Link>
                )}
                right={(
                    <button
                        type="button"
                        onClick={retry}
                        disabled={loading || loadingMore}
                        aria-label="Refresh hashtag"
                        className="grid h-11 w-11 place-items-center rounded-full text-[var(--ds-text-primary)] transition-colors hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:opacity-50"
                    >
                        <RefreshIcon size="lg" className={loading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" />
                    </button>
                )}
            />

            {loading ? <HashtagSkeleton /> : error || !detail ? (
                <SocialEmptyState
                    artwork={DISCOVERY_EMPTY_ARTWORK}
                    title={error?.toLowerCase().includes('not found') ? 'Hashtag not found' : 'Hashtag unavailable'}
                    description={error || 'This hashtag may not exist or is unavailable right now.'}
                    action={(
                        <div className="flex flex-wrap justify-center gap-2">
                            <button type="button" onClick={retry} className="min-h-11 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-5 text-sm font-semibold text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Try again</button>
                            <Link to="/explore" className="inline-flex min-h-11 items-center rounded-xl bg-[var(--ds-text-primary)] px-5 text-sm font-bold text-[var(--ds-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Explore</Link>
                        </div>
                    )}
                />
            ) : (
                <>
                    <HashtagSummaryCard hashtag={detail.hashtag} />
                    <SocialTabs tabs={HASHTAG_TABS} active={tab} onChange={value => { setTab(value as HashtagTab); setLoadMoreError(null) }} label="Hashtag posts" />

                    <div className="space-y-4 px-4 py-5 md:px-6 md:py-6">
                        {repairError ? (
                            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ds-warning)]/30 bg-[var(--ds-warning-muted)] px-4 py-3 text-sm text-[var(--ds-warning)]">
                                <span>{repairError}</span>
                                <button type="button" onClick={retry} className="min-h-11 rounded-md px-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Retry</button>
                            </div>
                        ) : null}
                        {loadMoreError ? (
                            <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ds-error)]/30 bg-[var(--ds-error-muted)] px-4 py-3 text-sm text-[var(--ds-error)]">
                                <span>{loadMoreError}</span>
                                <button type="button" onClick={() => void loadMore()} className="min-h-11 rounded-md px-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Retry</button>
                            </div>
                        ) : null}

                        <section aria-label={`${tab} hashtag posts`} className="min-w-0">
                            {activePage.items.length > 0 ? (
                                <div className="grid min-w-0 grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
                                    {activePage.items.map(post => (
                                        <div key={post.id} className="min-w-0">
                                            <DiscoverVideoCard video={post} onOpen={() => navigate(`/watch/${post.id}`)} />
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <SocialEmptyState
                                    artwork={DISCOVERY_EMPTY_ARTWORK}
                                    title={tab === 'recent' ? 'No recent posts yet' : 'No popular posts yet'}
                                    description={`There are no ${tab} posts for #${displayName} right now. Try the other tab or explore more content.`}
                                    action={tab === 'recent' ? <button type="button" onClick={() => setTab('popular')} className="min-h-11 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-5 text-sm font-semibold text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">View popular</button> : <button type="button" onClick={() => setTab('recent')} className="min-h-11 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-5 text-sm font-semibold text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">View recent</button>}
                                />
                            )}
                        </section>

                        {activePage.pagination.hasMore && activePage.pagination.nextCursor ? (
                            <div className="flex justify-center">
                                <button
                                    type="button"
                                    onClick={() => void loadMore()}
                                    disabled={loadingMore}
                                    className={clsx('min-h-11 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-5 text-sm font-semibold text-[var(--ds-text-primary)] transition-colors hover:border-[var(--ds-border-accent)] hover:text-[var(--ds-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:cursor-not-allowed disabled:opacity-50', loadingMore && 'cursor-wait')}
                                >
                                    {loadingMore ? 'Loading more…' : 'Load more posts'}
                                </button>
                            </div>
                        ) : null}

                        <section aria-labelledby="related-hashtags-heading" className="rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] p-4 shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] md:p-5">
                            <h2 id="related-hashtags-heading" className="mb-3 flex items-center gap-2 text-sm font-bold text-[var(--ds-text-primary)] md:text-base">
                                <HashtagIcon size="sm" color="accent" aria-hidden="true" /> Related hashtags
                            </h2>
                            {relatedHashtags.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                    {relatedHashtags.map(hashtag => (
                                        <Link
                                            key={hashtag.id || hashtag.name}
                                            to={`/hashtag/${encodeURIComponent(hashtag.name)}`}
                                            className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-[var(--ds-border)] bg-[var(--ds-bg)] px-4 text-xs font-semibold text-[var(--ds-text-primary)] transition-colors hover:border-[var(--ds-border-accent)] hover:text-[var(--ds-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                                        >
                                            <span className="truncate">#{hashtag.name}</span>
                                            <span className="shrink-0 text-[10px] font-medium tabular-nums text-[var(--ds-text-muted)]">{formatDiscoverCount(hashtag.usageCount)}</span>
                                        </Link>
                                    ))}
                                </div>
                            ) : <p className="text-sm text-[var(--ds-text-muted)]">No related hashtags are available yet.</p>}
                        </section>
                    </div>
                </>
            )}
        </SocialPage>
    )
}
