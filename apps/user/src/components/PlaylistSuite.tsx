import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  FolderPlus,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useAVYRA } from '../context/AVYRAContext';
import { useFrontendGaps } from '../context/FrontendGapsContext';
import { AppRoute, VideoPost } from '../types/AVYRA';
import { formatCompactCount, getGenreCoverUrl } from '../data/seedData';
import { formatT, useAVYRAI18n } from '../i18n/translations';
import { AVYRAButton, AVYRACard, AVYRAIconButton, AVYRAPageHeader } from './DesignSystem';

export const AddToPlaylistModal: React.FC<{
  post: VideoPost | null;
  onClose: () => void;
}> = ({ post, onClose }) => {
  const { preferences, showMessage } = useAVYRA();
  const { playlists, togglePostInPlaylist, createPlaylist } = useFrontendGaps();
  const { t } = useAVYRAI18n();
  const [newTitle, setNewTitle] = useState('');

  if (!post || typeof document === 'undefined') return null;

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    createPlaylist({
      title: newTitle,
      description: 'Curated AVYRA short video playlist',
      creatorUsername: preferences.myUsername,
      visibility: 'Public',
      coverGenre: post.genreKey,
      initialPostId: post.id,
    });
    showMessage(`Created "${newTitle.trim()}"`);
    setNewTitle('');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-elevated)] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[85dvh] flex flex-col rounded-t-3xl sm:rounded-3xl AVYRA-surface-5 overflow-hidden gift-pop-3d"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-color)]">
          <div className="min-w-0">
            <h3 className="font-display text-base font-extrabold text-[var(--text-primary)]">
              {t.playlistsAddBtn}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] truncate">{post.caption}</p>
          </div>
          <AVYRAIconButton
            size="sm"
            variant="ghost"
            onClick={onClose}
            aria-label={t.modalCloseAria}
          >
            <X size={16} />
          </AVYRAIconButton>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          <form onSubmit={handleQuickCreate} className="flex items-center gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={t.playlistsCreateBtn}
              className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs text-[var(--text-primary)]"
            />
            <AVYRAButton type="submit" size="sm" disabled={!newTitle.trim()}>
              <Plus size={14} /> {t.playlistsCreateBtn}
            </AVYRAButton>
          </form>

          <div className="space-y-2">
            {playlists.map((pl) => {
              const includes = pl.postIds.includes(post.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    const added = togglePostInPlaylist(pl.id, post.id);
                    showMessage(added ? `Added to ${pl.title}` : `Removed from ${pl.title}`);
                  }}
                  className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-left cursor-pointer ${
                    includes
                      ? 'border-[#25F4EE] bg-[#25F4EE]/10'
                      : 'border-[var(--border-color)] bg-[var(--bg-primary)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={getGenreCoverUrl(pl.coverGenre)}
                      alt={pl.title}
                      className="w-11 h-11 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {pl.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {formatT(t.playlistsEpisodesCount, { count: pl.postIds.length })} Â· {pl.visibility}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                      includes ? 'bg-[#25F4EE] text-[#0B0C10]' : 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {includes ? <Check size={14} /> : <Plus size={14} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const PlaylistDetailScreen: React.FC<{
  playlistId: string;
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ playlistId, onBack, onNavigate }) => {
  const { state, preferences, showMessage } = useAVYRA();
  const { playlists, updatePlaylist, togglePostInPlaylist, reorderPlaylistPost } = useFrontendGaps();
  const { t } = useAVYRAI18n();

  const playlist = useMemo(
    () => playlists.find((p) => p.id === playlistId),
    [playlists, playlistId]
  );

  const [editing, setEditing] = useState(false);
  const [titleInput, setTitleInput] = useState(playlist?.title ?? '');
  const [visInput, setVisInput] = useState<'Public' | 'Followers' | 'Private'>(
    playlist?.visibility ?? 'Public'
  );

  if (!playlist) {
    return (
      <div className="AVYRA-page-container space-y-4">
        <AVYRAPageHeader onBack={onBack} title={t.playlistsTitle} />
        <AVYRACard className="p-8 text-center text-sm text-[var(--text-secondary)]">
          {t.playlistsEmpty}
        </AVYRACard>
      </div>
    );
  }

  const isOwner = playlist.creatorUsername === preferences.myUsername;
  const episodes = playlist.postIds
    .map((id) => state.posts.find((p) => p.id === id))
    .filter((p): p is VideoPost => Boolean(p));

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={playlist.title}
        subtitle={`@${playlist.creatorUsername} Â· ${playlist.visibility}`}
        actions={
          isOwner ? (
            <AVYRAButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setTitleInput(playlist.title);
                setVisInput(playlist.visibility);
                setEditing((e) => !e);
              }}
            >
              <Edit3 size={13} /> {t.editVideoBtn}
            </AVYRAButton>
          ) : undefined
        }
      />

      <AVYRACard level={2} className="p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
        <img
          src={getGenreCoverUrl(playlist.coverGenre)}
          alt={playlist.title}
          className="w-24 h-24 rounded-2xl object-cover shrink-0 border border-[var(--border-color)]"
        />
        <div className="flex-1 min-w-0 space-y-1.5">
          <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">{playlist.description}</p>
          <div className="text-[11px] text-[var(--text-secondary)] font-mono-num">
            {formatT(t.playlistsEpisodesCount, { count: episodes.length })} Â·{' '}
            {formatCompactCount(playlist.totalViewsEst)} views
          </div>
        </div>
        {episodes[0] && (
          <AVYRAButton
            onClick={() => onNavigate({ name: 'VideoDetail', postId: episodes[0].id })}
          >
            <Play size={14} fill="currentColor" /> Play
          </AVYRAButton>
        )}
      </AVYRACard>

      {editing && (
        <AVYRACard level={2} className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
            />
            <select
              value={visInput}
              onChange={(e) =>
                setVisInput(e.target.value as 'Public' | 'Followers' | 'Private')
              }
              className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
            >
              <option value="Public">Public</option>
              <option value="Followers">Followers</option>
              <option value="Private">Private</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <AVYRAButton variant="secondary" size="sm" onClick={() => setEditing(false)}>
              {t.cancel}
            </AVYRAButton>
            <AVYRAButton
              size="sm"
              onClick={() => {
                updatePlaylist(playlist.id, {
                  title: titleInput.trim() || playlist.title,
                  visibility: visInput,
                });
                setEditing(false);
                showMessage('Playlist updated');
              }}
            >
              {t.save}
            </AVYRAButton>
          </div>
        </AVYRACard>
      )}

      <div className="space-y-2.5">
        {episodes.length === 0 ? (
          <AVYRACard className="p-8 text-center text-xs text-[var(--text-secondary)]">
            {t.playlistsEmpty}
          </AVYRACard>
        ) : (
          episodes.map((ep, idx) => (
            <AVYRACard
              key={ep.id}
              level={1}
              className="p-3 flex items-center justify-between gap-3"
            >
              <button
                type="button"
                onClick={() => onNavigate({ name: 'VideoDetail', postId: ep.id })}
                className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
              >
                <span className="font-mono-num text-xs font-extrabold text-[var(--text-secondary)] w-6 text-center shrink-0">
                  #{idx + 1}
                </span>
                <img
                  src={getGenreCoverUrl(ep.genreKey)}
                  alt={ep.caption}
                  className="w-12 h-16 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)] line-clamp-1">
                    {ep.caption}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    @{ep.creatorUsername} Â· {formatCompactCount(ep.viewsCount)} views Â· {ep.durationSec}s
                  </div>
                </div>
              </button>

              {isOwner && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <AVYRAIconButton
                    size="sm"
                    variant="ghost"
                    disabled={idx === 0}
                    onClick={() => reorderPlaylistPost(playlist.id, ep.id, 'up')}
                    title={t.playlistsReorderUp}
                    aria-label={t.playlistsReorderUp}
                  >
                    <ArrowUp size={14} />
                  </AVYRAIconButton>
                  <AVYRAIconButton
                    size="sm"
                    variant="ghost"
                    disabled={idx === episodes.length - 1}
                    onClick={() => reorderPlaylistPost(playlist.id, ep.id, 'down')}
                    title={t.playlistsReorderDown}
                    aria-label={t.playlistsReorderDown}
                  >
                    <ArrowDown size={14} />
                  </AVYRAIconButton>
                  <AVYRAIconButton
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      togglePostInPlaylist(playlist.id, ep.id);
                      showMessage(t.playlistsRemoveVideo);
                    }}
                    title={t.playlistsRemoveVideo}
                    aria-label={t.playlistsRemoveVideo}
                    className="!text-[#EF4444] hover:!border-[#EF4444]/40"
                  >
                    <Trash2 size={14} />
                  </AVYRAIconButton>
                </div>
              )}
            </AVYRACard>
          ))
        )}
      </div>
    </div>
  );
};

export const PlaylistsGridSection: React.FC<{
  username?: string;
  allowCreate?: boolean;
  onNavigate: (route: AppRoute) => void;
}> = ({ username, allowCreate = false, onNavigate }) => {
  const { preferences, showMessage } = useAVYRA();
  const { playlists, createPlaylist } = useFrontendGaps();
  const { t } = useAVYRAI18n();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');

  const list = useMemo(() => {
    if (!username) return playlists;
    const filtered = playlists.filter((p) => p.creatorUsername === username);
    return filtered.length > 0 ? filtered : playlists.slice(0, 1);
  }, [playlists, username]);

  return (
    <div className="space-y-3">
      {allowCreate && (
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold text-[var(--text-secondary)]">
            {t.playlistsTitle} ({list.length})
          </div>
          <AVYRAButton size="sm" variant="secondary" onClick={() => setCreating((c) => !c)}>
            <FolderPlus size={13} /> {t.playlistsCreateBtn}
          </AVYRAButton>
        </div>
      )}

      {creating && (
        <AVYRACard level={2} className="p-4 space-y-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Playlist title (e.g. Mustang Bike Diaries)"
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
          />
          <input
            type="text"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Short description..."
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs"
          />
          <div className="flex justify-end gap-2">
            <AVYRAButton size="sm" variant="secondary" onClick={() => setCreating(false)}>
              {t.cancel}
            </AVYRAButton>
            <AVYRAButton
              size="sm"
              disabled={!title.trim()}
              onClick={() => {
                createPlaylist({
                  title,
                  description: desc || 'AVYRA curated series',
                  creatorUsername: preferences.myUsername,
                  visibility: 'Public',
                  coverGenre: 'travel',
                });
                setTitle('');
                setDesc('');
                setCreating(false);
                showMessage('Playlist created');
              }}
            >
              {t.playlistsCreateBtn}
            </AVYRAButton>
          </div>
        </AVYRACard>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {list.map((pl) => (
          <AVYRACard
            key={pl.id}
            level={2}
            interactive
            onClick={() => onNavigate({ name: 'PlaylistDetail', playlistId: pl.id })}
            className="p-3.5 flex items-center gap-3"
          >
            <img
              src={getGenreCoverUrl(pl.coverGenre)}
              alt={pl.title}
              className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[var(--border-color)]"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                {pl.title}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] line-clamp-1 mt-0.5">
                {pl.description}
              </p>
              <div className="text-[10px] font-mono-num text-[#25F4EE] mt-1">
                {formatT(t.playlistsEpisodesCount, { count: pl.postIds.length })} Â· {pl.visibility}
              </div>
            </div>
          </AVYRACard>
        ))}
      </div>
    </div>
  );
};

