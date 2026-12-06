import React, { useEffect, useMemo, useState } from 'react';
import {
  Film,
  Gamepad2,
  Monitor,
  Play,
  Radio,
  Sparkles,
  Swords,
} from 'lucide-react';
import type { AppRoute } from '../types/AVYRA';
import { useAVYRA } from '../context/AVYRAContext';
import { useAVYRAI18n } from '../i18n/translations';
import { formatCompactCount, getGenreCoverUrl } from '../data/seedData';
import { platformApi, type ServerLiveRoomDto } from '../services/platformClient';
import {
  CrystalGlassCard,
  GlassSearchBar,
  AVYRAButton,
  AVYRAPageHeader,
  AVYRASectionHeader,
  AVYRAStatusBanner,
} from '../components/DesignSystem';
import { CreatorAvatar, VerifiedBadge } from '../components/CommonComponents';
import { EmptyState, StreamStatus } from '../components/StudioPrimitives';

const GAME_CATALOG = [
  { id: 'All', title: 'All Games', genre: 'gaming' },
  { id: 'PUBG Mobile', title: 'PUBG Mobile', genre: 'gaming' },
  { id: 'Valorant', title: 'Valorant', genre: 'technology' },
  { id: 'Free Fire', title: 'Free Fire', genre: 'gaming' },
  { id: 'Mobile Legends', title: 'Mobile Legends', genre: 'gaming' },
  { id: 'eFootball', title: 'eFootball', genre: 'sports' },
];

export const GamingDiscoveryScreen: React.FC<{
  initialGame?: string;
  onNavigate: (route: AppRoute) => void;
}> = ({ initialGame, onNavigate }) => {
  const { state } = useAVYRA();
  const liveSessions = state.liveSessions;
  const { t } = useAVYRAI18n();
  const [selectedGame, setSelectedGame] = useState(initialGame || 'All');
  const [query, setQuery] = useState('');
  const [serverRooms, setServerRooms] = useState<ServerLiveRoomDto[]>([]);
  const [serverLoaded, setServerLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    platformApi
      .listLiveRooms('Gaming')
      .then((res) => {
        if (!cancelled) {
          setServerRooms(res.rooms);
          setServerLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setServerLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const gamingSessions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return liveSessions.filter((s) => {
      const isGaming =
        s.category.toLowerCase() === 'gaming' ||
        s.genreKey.toLowerCase() === 'gaming' ||
        s.category.toLowerCase() === 'technology';
      if (!isGaming) return false;
      if (selectedGame !== 'All') {
        const hay = `${s.title} ${s.category}`.toLowerCase();
        if (!hay.includes(selectedGame.toLowerCase().split(' ')[0])) return false;
      }
      if (q) {
        return `${s.title} ${s.hostName} ${s.hostUsername} ${s.category}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [liveSessions, query, selectedGame]);

  const gamingClips = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.posts.filter((p) => {
      const isGamePost =
        p.genreKey === 'gaming' ||
        p.genreKey === 'technology' ||
        p.hashtags.some((h) => h.toLowerCase().includes('esports') || h.toLowerCase().includes('gaming'));
      if (!isGamePost) return false;
      if (q) {
        return `${p.caption} ${p.creatorUsername} ${p.hashtags.join(' ')}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [query, state.posts]);

  return (
    <div className="AVYRA-page-container space-y-6">
      <AVYRAPageHeader
        title={t.gamingTitle}
        subtitle={t.gamingSub}
        actions={
          <>
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={() => onNavigate({ name: 'Recordings' })}
            >
              <Film size={14} /> {t.gamingOpenRecordingsBtn}
            </AVYRAButton>
            <AVYRAButton
              size="sm"
              variant="primary"
              onClick={() => onNavigate({ name: 'GoLivePreview', initialMode: 'gaming' })}
            >
              <Monitor size={14} /> {t.gamingGoStudioBtn}
            </AVYRAButton>
          </>
        }
      />

      {/* Hero Gaming Studio Banner */}
      <CrystalGlassCard className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#25F4EE]">
              <Gamepad2 size={15} />
              <span>Desktop OBS WebSocket v5 Â· Browser Display Capture Â· Cross-Room PK Option B</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
              Go LIVE from Browser Screen Capture or Local OBS Studio
            </h2>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Stream gameplay on desktop or web, monitor live chat and mic/desktop audio meters, record verified clips with MediaRecorder, and compete in server-authoritative PK battles.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <AVYRAButton
              variant="cyan"
              onClick={() => onNavigate({ name: 'GoLivePreview', initialMode: 'obs' })}
            >
              <Sparkles size={14} /> OBS Setup & Connect
            </AVYRAButton>
            <AVYRAButton
              variant="primary"
              onClick={() => onNavigate({ name: 'GoLivePreview', initialMode: 'gaming' })}
            >
              <Radio size={14} /> Open LIVE Studio
            </AVYRAButton>
          </div>
        </div>
      </CrystalGlassCard>

      {/* Search & Game Category Tabs */}
      <div className="space-y-3">
        <GlassSearchBar
          value={query}
          onChange={setQuery}
          onClear={() => setQuery('')}
          placeholder="Search games, Nepal scrims, streamers or tags..."
        />

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {GAME_CATALOG.map((g) => {
            const active = selectedGame === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGame(g.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#F23868] to-[#B388FF] text-white shadow'
                    : 'lg-floating text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {g.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Server-Authoritative Gaming Rooms */}
      {serverLoaded && serverRooms.length > 0 && (
        <section className="space-y-3">
          <AVYRASectionHeader
            title="Server-Managed Gaming Rooms"
            metaText={`${serverRooms.length} registered`}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {serverRooms.map((rm) => (
              <div key={rm.id} className="p-4 rounded-2xl lg-primary space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <StreamStatus
                    state={rm.state}
                    providerLabel={rm.captureProvider.replace('_', ' ')}
                  />
                  {rm.activeBattleId && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F23868]">
                      <Swords size={12} /> PK Option B
                    </span>
                  )}
                </div>
                <div className="font-display text-sm font-bold text-[var(--text-primary)] line-clamp-1">
                  {rm.title}
                </div>
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>@{rm.hostUsername}</span>
                  <span>{rm.gameTag || rm.category}</span>
                </div>
                <div className="text-[11px] font-mono-num text-[var(--text-secondary)] truncate">
                  Ingest: {rm.verifiedPublisherConnected ? 'Publisher connected' : 'Awaiting MediaMTX publisher'}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive LIVE Gaming Directory */}
      <section className="space-y-3">
        <AVYRASectionHeader
          title={t.gamingLiveChannels}
          metaText={`${gamingSessions.length} channels`}
        />

        {gamingSessions.length === 0 ? (
          <EmptyState
            title="No matching Gaming LIVE rooms"
            subtitle="Try another game filter or launch your own Gaming LIVE Studio."
            actionLabel={t.gamingGoStudioBtn}
            onAction={() => onNavigate({ name: 'GoLivePreview', initialMode: 'gaming' })}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {gamingSessions.map((session) => (
              <div
                key={session.id}
                onClick={() => onNavigate({ name: 'LiveRoom', sessionId: session.id })}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onNavigate({ name: 'LiveRoom', sessionId: session.id })}
                className="group rounded-3xl lg-primary overflow-hidden cursor-pointer card-3d flex flex-col"
              >
                <div className="relative aspect-video bg-black overflow-hidden">
                  <img
                    src={getGenreCoverUrl(session.genreKey)}
                    alt={session.title}
                    className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#FF3158] text-white text-[10px] font-extrabold uppercase">
                      {session.isScheduled ? 'Scheduled' : 'LIVE'}
                    </span>
                    {session.pkBattle?.isActive && (
                      <span className="px-2 py-1 rounded-lg bg-[#B388FF]/90 text-white text-[10px] font-extrabold inline-flex items-center gap-1">
                        <Swords size={10} /> PK
                      </span>
                    )}
                  </div>
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs text-white font-semibold">
                    <span>{session.category}</span>
                    {!session.isScheduled && (
                      <span className="font-mono-num">{formatCompactCount(session.viewerCount)} watching</span>
                    )}
                  </div>
                </div>
                <div className="p-4 flex items-center gap-3">
                  <CreatorAvatar
                    displayName={session.hostName}
                    size={36}
                    genreKey={session.genreKey}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                      {session.title}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                      <span className="truncate">@{session.hostUsername}</span>
                      {session.hostVerified && <VerifiedBadge size={12} />}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Gaming Clips & Shorts */}
      <section className="space-y-3">
        <AVYRASectionHeader
          title={t.gamingRelatedClips}
          metaText={`${gamingClips.length} clips`}
          action={
            <AVYRAButton
              size="sm"
              variant="ghost"
              onClick={() => onNavigate({ name: 'Recordings' })}
            >
              View My Recordings â†’
            </AVYRAButton>
          }
        />

        {gamingClips.length === 0 ? (
          <AVYRAStatusBanner
            tone="info"
            message="No gaming clips match your query yet. Record gameplay in Studio or browse all Discover clips."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {gamingClips.map((post) => (
              <div
                key={post.id}
                onClick={() => onNavigate({ name: 'VideoDetail', postId: post.id })}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onNavigate({ name: 'VideoDetail', postId: post.id })}
                className="group relative aspect-[3/4] rounded-2xl overflow-hidden lg-primary cursor-pointer"
              >
                <img
                  src={getGenreCoverUrl(post.genreKey)}
                  alt={post.caption}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
                <div className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center">
                  <Play size={13} fill="currentColor" />
                </div>
                <div className="absolute bottom-2.5 inset-x-2.5 space-y-1 text-white">
                  <p className="text-xs font-semibold line-clamp-2 leading-snug">{post.caption}</p>
                  <div className="flex items-center justify-between text-[10px] text-white/75 font-mono-num">
                    <span>@{post.creatorUsername}</span>
                    <span>{formatCompactCount(post.viewsCount)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

