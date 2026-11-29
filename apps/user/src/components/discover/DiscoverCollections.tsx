import type { ComponentType } from 'react'
import clsx from 'clsx'
import {
    CameraIcon, FlameIcon, GamingIcon, LaptopIcon, LikeIcon, MusicIcon, PlaneIcon,
    PlayIcon, ShirtIcon, SparklesIcon, TrophyIcon, UtensilsIcon,
} from '../icons'
import type { IconSizeToken } from '../icons'
import {
    discoverVideoThumbnail, formatDiscoverCount, formatPublishedAge, type DiscoverVideo,
} from './DiscoverVideoCard'

export type DiscoverCategoryItem = {
    name: string
    icon: ComponentType<{ size?: IconSizeToken | number; className?: string }>
    artwork?: string
    backgroundClass: string
}

export const DISCOVER_CATEGORIES: DiscoverCategoryItem[] = [
    { name: 'For You', icon: SparklesIcon, backgroundClass: 'from-[#57367e] via-[#302451] to-[#18162c]' },
    { name: 'Trending', icon: FlameIcon, backgroundClass: 'from-[#9a365c] via-[#552340] to-[#21182e]' },
    { name: 'Travel', icon: PlaneIcon, artwork: '/assets/discover/genre-travel.webp', backgroundClass: 'from-cyan-500 to-violet-900' },
    { name: 'Music', icon: MusicIcon, artwork: '/assets/discover/genre-music.webp', backgroundClass: 'from-fuchsia-500 to-violet-900' },
    { name: 'Comedy', icon: CameraIcon, artwork: '/assets/discover/genre-comedy.webp', backgroundClass: 'from-amber-400 to-rose-700' },
    { name: 'Gaming', icon: GamingIcon, artwork: '/assets/discover/genre-gaming.webp', backgroundClass: 'from-cyan-400 to-indigo-950' },
    { name: 'Food', icon: UtensilsIcon, artwork: '/assets/discover/genre-food.webp', backgroundClass: 'from-orange-400 to-rose-800' },
    { name: 'Fashion', icon: ShirtIcon, artwork: '/assets/discover/genre-fashion.webp', backgroundClass: 'from-pink-400 to-purple-900' },
    { name: 'Sports', icon: TrophyIcon, artwork: '/assets/discover/genre-sports.webp', backgroundClass: 'from-emerald-400 to-blue-900' },
    { name: 'Technology', icon: LaptopIcon, artwork: '/assets/discover/genre-technology.webp', backgroundClass: 'from-sky-400 to-violet-950' },
    { name: 'Lifestyle', icon: LikeIcon, artwork: '/assets/discover/genre-lifestyle.webp', backgroundClass: 'from-rose-300 to-teal-900' },
]

export function DiscoverGenres({ category, onSelect }: { category: string; onSelect: (category: string) => void }) {
    return (
        <section aria-labelledby="discover-genres-heading" className="min-w-0">
            <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                    <p className="tn-small mb-1 hidden font-semibold uppercase tracking-[0.16em] text-[var(--ds-text-muted)] sm:block">Explore by topic</p>
                    <h2 id="discover-genres-heading" className="mobile-section-title tn-h3 text-[var(--ds-text-primary)]">Video Genres</h2>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-[var(--ds-text-muted)]">Swipe to explore</span>
            </div>
            <div className="mobile-scroll-row flex max-w-full snap-x gap-2 overflow-x-auto pb-1 sm:gap-3">
                {DISCOVER_CATEGORIES.map(item => {
                    const Icon = item.icon
                    const active = category === item.name
                    return (
                        <button
                            key={item.name}
                            type="button"
                            onClick={() => onSelect(item.name)}
                            aria-label={`Show ${item.name} videos`}
                            aria-pressed={active}
                            className={clsx(
                                'group relative isolate h-[146px] w-[108px] shrink-0 snap-start overflow-hidden rounded-[14px] border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg)] transition-transform duration-[var(--ds-motion-fast)] motion-reduce:transition-none sm:h-[180px] sm:w-[136px] sm:rounded-[18px] lg:h-[196px] lg:w-[150px]',
                                active
                                    ? 'border-[var(--ds-accent)] shadow-[0_0_0_2px_var(--ds-accent),var(--ds-elevation-2)]'
                                    : 'border-[var(--ds-border-subtle)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] hover:-translate-y-0.5 hover:border-[var(--ds-border-hover)] motion-reduce:transform-none',
                            )}
                        >
                            {item.artwork ? (
                                <img src={item.artwork} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[var(--ds-motion-slow)] group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none" />
                            ) : (
                                <div className={clsx('absolute inset-0 bg-gradient-to-br', item.backgroundClass)} aria-hidden="true">
                                    <span className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/15 blur-xl" />
                                    <span className="absolute -bottom-8 -left-6 h-24 w-24 rounded-full bg-cyan-300/15 blur-xl" />
                                    <Icon size="3xl" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white/90 drop-shadow-lg" />
                                </div>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/5" aria-hidden="true" />
                            {active ? <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--ds-accent)] shadow-[0_0_0_3px_rgba(0,0,0,0.25)]" aria-hidden="true" /> : null}
                            <span className="absolute inset-x-0 bottom-0 p-3 text-[12px] font-extrabold leading-tight text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)] sm:p-3.5 sm:text-sm">{item.name}</span>
                        </button>
                    )
                })}
            </div>
        </section>
    )
}

export function SelectedByTiknp({ videos, onOpen }: { videos: DiscoverVideo[]; onOpen: (video: DiscoverVideo) => void }) {
    return (
        <section aria-labelledby="selected-by-tiknp-heading" className="min-w-0">
            <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                    <p className="tn-small mb-1 hidden font-semibold uppercase tracking-[0.16em] text-[var(--ds-text-muted)] sm:block">Editor highlights</p>
                    <h2 id="selected-by-tiknp-heading" className="mobile-section-title tn-h3 text-[var(--ds-text-primary)]">Selected by TikNP</h2>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ds-accent)]"><SparklesIcon size="sm" aria-hidden="true" /> Handpicked</span>
            </div>
            <div className="mobile-scroll-row flex max-w-full snap-x gap-2 overflow-x-auto pb-1 sm:gap-3">
                {videos.slice(0, 6).map((video, index) => {
                    const age = formatPublishedAge(video.publishedAt)
                    return (
                        <button
                            key={video.id}
                            type="button"
                            onClick={() => onOpen(video)}
                            aria-label={`Watch ${video.caption || `video by @${video.creator.username}`} selected by TikNP`}
                            className="group relative isolate aspect-[4/5] w-[72%] max-w-[300px] shrink-0 snap-start overflow-hidden rounded-[18px] border border-[var(--ds-border-subtle)] bg-[var(--ds-bg-surface)] text-left shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg)] sm:aspect-[16/10] sm:w-[340px] sm:rounded-[22px]"
                        >
                            <img
                                src={discoverVideoThumbnail(video)}
                                alt={video.caption || `Video by @${video.creator.username}`}
                                loading={index === 0 ? 'eager' : 'lazy'}
                                decoding="async"
                                onError={event => {
                                    event.currentTarget.onerror = null
                                    event.currentTarget.src = video.creator.avatarUrl || `https://picsum.photos/seed/${video.id}/900/1200`
                                }}
                                className="absolute inset-0 h-full w-full object-cover transition-transform duration-[var(--ds-motion-slow)] ease-out group-hover:scale-[1.025] motion-reduce:transform-none motion-reduce:transition-none"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/10" aria-hidden="true" />
                            <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/35 px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.1em] text-white backdrop-blur-md"><SparklesIcon size="sm" color="inherit" aria-hidden="true" /> TikNP pick</span>
                            {age ? <span className="absolute right-3 top-3 rounded-full bg-black/35 px-2 py-1 text-[9px] font-semibold text-white/90 backdrop-blur-sm">{age}</span> : null}
                            <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-4 sm:p-5">
                                <div className="min-w-0 flex-1">
                                    <h3 className="line-clamp-2 text-base font-extrabold leading-5 text-white drop-shadow-sm sm:text-xl sm:leading-6">{video.caption || 'A story worth watching'}</h3>
                                    <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold text-white/85">
                                        <span className="inline-flex min-w-0 items-center gap-1"><span className="max-w-[140px] truncate">@{video.creator.username}</span>{video.creator.isVerified ? <span aria-label="Verified creator" className="text-cyan-300">✓</span> : null}</span>
                                        <span className="inline-flex items-center gap-1"><PlayIcon size="sm" color="inherit" aria-hidden="true" />{formatDiscoverCount(video.viewsCount)}</span>
                                    </div>
                                </div>
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-black shadow-lg transition-transform duration-[var(--ds-motion-fast)] group-hover:scale-105 motion-reduce:transform-none"><PlayIcon size="md" fill="currentColor" className="translate-x-px" aria-hidden="true" /></span>
                            </div>
                        </button>
                    )
                })}
            </div>
        </section>
    )
}

export function DiscoverSkeleton() {
    return (
        <div aria-label="Loading Discover videos" aria-busy="true" className="space-y-6 sm:space-y-8">
            <section aria-hidden="true">
                <div className="mb-3 h-7 w-40 animate-pulse rounded-lg bg-[var(--ds-bg-surface)] motion-reduce:animate-none" />
                <div className="mobile-scroll-row flex gap-2 overflow-hidden sm:gap-3">
                    {Array.from({ length: 3 }, (_, index) => <div key={index} className="aspect-[4/5] w-[72%] max-w-[300px] shrink-0 animate-pulse rounded-[18px] bg-[var(--ds-bg-surface)] motion-reduce:animate-none sm:aspect-[16/10] sm:w-[340px] sm:rounded-[22px]" />)}
                </div>
            </section>
            <section aria-hidden="true">
                <div className="mb-3 h-7 w-36 animate-pulse rounded-lg bg-[var(--ds-bg-surface)] motion-reduce:animate-none" />
                <div className="grid grid-cols-2 gap-x-1 gap-y-3 sm:grid-cols-3 sm:gap-x-3 lg:grid-cols-4">
                    {Array.from({ length: 8 }, (_, index) => <div key={index} className="aspect-[9/16] animate-pulse rounded-[10px] bg-[var(--ds-bg-surface)] motion-reduce:animate-none sm:rounded-2xl" />)}
                </div>
            </section>
        </div>
    )
}
