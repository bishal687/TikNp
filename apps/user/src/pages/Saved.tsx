import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Avatar, Button, Dialog, EmptyState } from '../components/ui'
import { PageHero } from '../components/PageArt'
import { videos } from './VideoDetail'
import {
  FormSearchIcon, FormGridIcon, FormListIcon, FormPlusIcon, FormDeleteIcon, FormEditIcon,
  FormCloseIcon, ShareIcon, LikeIcon, PlayIcon, FormImageIcon,
  MoreIcon, FolderIcon, FolderPlusIcon, FormCheckIcon, BackIcon,
} from '../components/icons'

type SavedMediaType = 'video' | 'photo'

type SavedItem = {
  id: string
  mediaType: SavedMediaType
  thumbnail: string
  duration?: string
  caption: string
  hashtags: string[]
  creator: { id: string; name: string; username: string; avatar: string; verified?: boolean }
  views: number
  savedAt: string
  savedTs: number
  uploadedAt: string
  collectionIds: string[]
  favorite: boolean
}

type Collection = {
  id: string
  name: string
  description?: string
  createdAt: number
}

const now = Date.now()
const seedItems: SavedItem[] = [
  ...videos.slice(0, 8).map((v, i) => ({
    id: v.id,
    mediaType: 'video' as const,
    thumbnail: v.thumbnail,
    duration: v.duration,
    caption: v.caption,
    hashtags: v.hashtags,
    creator: v.creator,
    views: v.views,
    savedAt: i === 0 ? 'Just now' : i < 3 ? `${i + 1}h ago` : `${i}d ago`,
    savedTs: now - i * 3600000,
    uploadedAt: v.createdAt,
    collectionIds: i % 3 === 0 ? ['c1'] : [],
    favorite: i % 2 === 0,
  })),
  ...Array.from({ length: 4 }).map((_, i) => ({
    id: `ph${i + 1}`,
    mediaType: 'photo' as const,
    thumbnail: `https://picsum.photos/seed/savedph${i + 1}/600/800`,
    caption: ['Sunset in Pokhara', 'Kathmandu street art', 'Chitwan wildlife', 'Lalitpur heritage'][i],
    hashtags: ['nepal', 'travel', 'photo'][i === 0 ? 0 : 1] ? ['nepal', 'travel'] : ['nepal'],
    creator: (videos[i % Math.max(1, videos.length)]?.creator) ?? { id: 'demo', name: 'Creator', username: 'creator', avatar: 'https://i.pravatar.cc/100?img=1', verified: false },
    views: 1200 + i * 300,
    savedAt: `${i + 2}d ago`,
    savedTs: now - (i + 8) * 86400000,
    uploadedAt: `${i + 1}d ago`,
    collectionIds: [],
    favorite: i === 1,
  })),
]

const seedCollections: Collection[] = [
  { id: 'c1', name: 'Travel Nepal', description: 'Trips and places across Nepal', createdAt: now - 86400000 },
  { id: 'c2', name: 'Inspiration', description: 'Ideas for future posts', createdAt: now - 172800000 },
]

const SPECIAL = {
  all: 'all',
  favorites: 'favorites',
  recent: 'recent',
  videos: 'videos',
  photos: 'photos',
}

export default function Saved() {
  const navigate = useNavigate()
  const [items, setItems] = useState<SavedItem[]>(seedItems)
  const [collections, setCollections] = useState<Collection[]>(seedCollections)
  const [selected, setSelected] = useState<string>(SPECIAL.all)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<'recent' | 'oldest' | 'views' | 'uploaded'>('recent')
  const [typeFilter, setTypeFilter] = useState<'all' | 'video' | 'photo' | 'favorites'>('all')
  const [collectionMenu, setCollectionMenu] = useState<string | null>(null)
  const [listMenuOpen, setListMenuOpen] = useState<string | null>(null)

  // dialogs
  const [createOpen, setCreateOpen] = useState(false)
  const [newCollectionName, setNewCollectionName] = useState('')
  const [newCollectionDesc, setNewCollectionDesc] = useState('')
  const [renameTarget, setRenameTarget] = useState<Collection | null>(null)
  const [renameName, setRenameName] = useState('')
  const [deleteCollectionTarget, setDeleteCollectionTarget] = useState<Collection | null>(null)
  const [addToCollectionItem, setAddToCollectionItem] = useState<SavedItem | null>(null)

  const visibleItems = useMemoItems(items, collections, selected, search, sort, typeFilter)

  const selectedCollection = collections.find(c => c.id === selected)
  const emptyTitle = search
    ? 'No search results'
    : selected === SPECIAL.favorites
    ? 'No favorites yet'
    : selected === SPECIAL.videos
    ? 'No saved videos'
    : selected === SPECIAL.photos
    ? 'No saved photos'
    : selectedCollection
    ? 'This collection is empty'
    : items.length === 0
    ? 'No saved posts'
    : 'No saved content'
  const emptyDesc = search
    ? 'Try different keywords.'
    : selected === SPECIAL.favorites
    ? 'Tap the heart on a saved post to add it to favorites.'
    : selectedCollection
    ? 'Add saved posts to this collection to see them here.'
    : 'Save videos and photos to build your library.'

  const createCollection = () => {
    const name = newCollectionName.trim()
    if (!name) return
    const c: Collection = { id: `col-${Date.now()}`, name, description: newCollectionDesc.trim() || undefined, createdAt: Date.now() }
    setCollections(prev => [...prev, c])
    setNewCollectionName('')
    setNewCollectionDesc('')
    setCreateOpen(false)
  }

  const renameCollection = () => {
    if (!renameTarget) return
    const name = renameName.trim()
    if (!name) return
    setCollections(prev => prev.map(c => (c.id === renameTarget.id ? { ...c, name } : c)))
    setRenameTarget(null)
    setRenameName('')
  }

  const deleteCollection = (id: string) => {
    setCollections(prev => prev.filter(c => c.id !== id))
    setItems(prev => prev.map(it => ({ ...it, collectionIds: it.collectionIds.filter(cid => cid !== id) })))
    if (selected === id) setSelected(SPECIAL.all)
    setDeleteCollectionTarget(null)
  }

  const toggleFavorite = (id: string) => {
    setItems(prev => prev.map(it => (it.id === id ? { ...it, favorite: !it.favorite } : it)))
  }

  const removeSaved = (id: string) => {
    setItems(prev => prev.filter(it => it.id !== id))
  }

  const addToCollection = (itemId: string, collectionId: string) => {
    setItems(prev => prev.map(it => (it.id === itemId && !it.collectionIds.includes(collectionId) ? { ...it, collectionIds: [...it.collectionIds, collectionId] } : it)))
    setAddToCollectionItem(null)
  }

  const removeFromCollection = (itemId: string, collectionId: string) => {
    setItems(prev => prev.map(it => (it.id === itemId ? { ...it, collectionIds: it.collectionIds.filter(c => c !== collectionId) } : it)))
  }

  const handleShare = async (item: SavedItem) => {
    const url = `${window.location.origin}/watch/${item.id}`
    if (navigator.share) {
      try { await navigator.share({ title: item.caption, text: item.caption, url }) } catch {}
    } else {
      try { await navigator.clipboard.writeText(url) } catch {}
    }
  }

  const openItem = (item: SavedItem) => {
    if (item.mediaType === 'video') navigate(`/watch/${item.id}`)
  }

  const collectionName = (ids: string[]) => {
    if (ids.length === 0) return null
    const c = collections.find(col => col.id === ids[0])
    return c ? c.name : null
  }

  const totalCount = items.length
  const favCount = items.filter(i => i.favorite).length

  return (
    <div className="h-full flex">
      {/* Collection sidebar */}
      <aside className="hidden md:flex w-60 flex-col border-r border-[var(--ds-border)] p-4 gap-2 overflow-y-auto shrink-0">
        <h2 className="text-xs uppercase tracking-wider text-[var(--ds-text-muted)] font-semibold mb-1">Library</h2>
        {[
          { id: SPECIAL.all, label: 'All saved', count: totalCount },
          { id: SPECIAL.favorites, label: 'Favorites', count: favCount },
          { id: SPECIAL.recent, label: 'Recently saved', count: items.filter(i => (Date.now() - i.savedTs) < 86400000 * 3).length },
          { id: SPECIAL.videos, label: 'Videos', count: items.filter(i => i.mediaType === 'video').length },
          { id: SPECIAL.photos, label: 'Photos', count: items.filter(i => i.mediaType === 'photo').length },
        ].map(s => (
          <button
            key={s.id}
            onClick={() => setSelected(s.id)}
            className={`flex items-center justify-between px-3 py-2 rounded-xl text-sm transition ${selected === s.id ? 'bg-[var(--ds-gradient-primary)] text-[var(--ds-text-inverse)] shadow-[0_0_0_1px_rgba(242,56,104,0.25)]' : 'text-[var(--ds-text-secondary)] hover:bg-[var(--ds-surface)]'}`}
          >
            <span>{s.label}</span>
            <span className="text-xs text-[var(--ds-text-muted)]">{s.count}</span>
          </button>
        ))}

        <div className="mt-3 border-t border-[var(--ds-border)] pt-3">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs uppercase tracking-wider text-[var(--ds-text-muted)] font-semibold">My collections</h2>
            <button onClick={() => setCreateOpen(true)} className="p-1 rounded-full hover:bg-[var(--ds-surface)]" aria-label="Create collection">
              <FormPlusIcon size="sm" color="accent" />
            </button>
          </div>
          {collections.length === 0 ? (
            <p className="text-xs text-[var(--ds-text-muted)] px-2">No collections yet.</p>
          ) : (
            collections.map(c => (
              <div key={c.id} className="group relative">
                <button
                  onClick={() => setSelected(c.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm transition ${selected === c.id ? 'bg-[var(--ds-gradient-primary)] text-[var(--ds-text-inverse)] shadow-[0_0_0_1px_rgba(242,56,104,0.25)]' : 'text-[var(--ds-text-secondary)] hover:bg-[var(--ds-surface)]'}`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <FolderIcon size="sm" /> {c.name}
                  </span>
                  <span className="text-xs text-[var(--ds-text-muted)]">{items.filter(i => i.collectionIds.includes(c.id)).length}</span>
                </button>
                <button
                  onClick={e => { e.stopPropagation(); setCollectionMenu(collectionMenu === c.id ? null : c.id) }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-[var(--ds-surface-elevated)]"
                  aria-label="Collection options"
                >
                  <MoreIcon size="xs" />
                </button>
                {collectionMenu === c.id && (
                  <div className="absolute right-0 top-8 bg-[var(--ds-surface-elevated)] rounded-xl shadow-lg py-1 z-30 w-36 border border-[var(--ds-border)]">
                    <button onClick={() => { setRenameTarget(c); setRenameName(c.name); setCollectionMenu(null) }} className="w-full flex items-center gap-2 text-left px-3 py-2 text-sm hover:bg-[var(--ds-surface)]">
                      <FormEditIcon size="xs" /> Rename
                    </button>
                    <button onClick={() => { setDeleteCollectionTarget(c); setCollectionMenu(null) }} className="w-full flex items-center gap-2 text-left px-3 py-2 text-sm hover:bg-[var(--ds-surface)] text-[var(--ds-error)]">
                      <FormDeleteIcon size="xs" /> Delete
                    </button>
                  </div>
                )}
              </div>
            )))
          }
          </div>
        </aside>

      {/* Main */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-4 md:p-3 md:p-4 lg:p-6 space-y-4">
          {/* Header */}
          <PageHero
            variant="spark"
            compact
            eyebrow="Library"
            title="Saved"
            subtitle="Your favorite videos and collections."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <FormSearchIcon size="md" className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50" />
                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search saved..."
                    className="pl-9 pr-3 py-2 rounded-full text-sm w-44 text-white placeholder-white/50 focus:outline-none focus:ring-2"
                    style={{background:'rgba(242,56,104,0.08)', border:'1px solid rgba(242,56,104,0.25)'}}
                  />
                </div>
                <div className="flex items-center gap-1 rounded-full p-1" style={{background:'rgba(242,56,104,0.08)', border:'1px solid rgba(242,56,104,0.25)'}}>
                  <button onClick={() => setView('grid')} className={`p-1.5 rounded-full transition ${view === 'grid' ? 'text-white' : 'text-white/60 hover:text-white'}`} style={view === 'grid' ? {background:'linear-gradient(135deg, rgba(242,56,104,0.85), rgba(179,136,255,0.7))', boxShadow:'0 0 12px rgba(242,56,104,0.4)'} : undefined} aria-label="Grid view">
                    <FormGridIcon size="md" />
                  </button>
                  <button onClick={() => setView('list')} className={`p-1.5 rounded-full transition ${view === 'list' ? 'text-white' : 'text-white/60 hover:text-white'}`} style={view === 'list' ? {background:'linear-gradient(135deg, rgba(242,56,104,0.85), rgba(179,136,255,0.7))', boxShadow:'0 0 12px rgba(242,56,104,0.4)'} : undefined} aria-label="List view">
                    <FormListIcon size="md" />
                  </button>
                </div>
                <select
                  value={sort}
                  onChange={e => setSort(e.target.value as any)}
                  className="bg-white/10 border border-white/15 rounded-full px-3 py-2 text-xs text-white"
                >
                  <option value="recent">Recently saved</option>
                  <option value="oldest">Oldest saved</option>
                  <option value="views">Most viewed</option>
                  <option value="uploaded">Recently uploaded</option>
                </select>
                <select
                  value={typeFilter}
                  onChange={e => setTypeFilter(e.target.value as any)}
                  className="bg-white/10 border border-white/15 rounded-full px-3 py-2 text-xs text-white"
                >
                  <option value="all">All</option>
                  <option value="video">Videos</option>
                  <option value="photo">Photos</option>
                  <option value="favorites">Favorites</option>
                </select>
              </div>
            }
          />

          {/* Mobile collection nav */}
          <div className="md:hidden flex gap-2 overflow-x-auto pb-2">
            {[
              { id: SPECIAL.all, label: 'All' },
              { id: SPECIAL.favorites, label: 'Favorites' },
              { id: SPECIAL.videos, label: 'Videos' },
              { id: SPECIAL.photos, label: 'Photos' },
              ...collections.map(c => ({ id: c.id, label: c.name })),
            ].map(s => (
              <button
                key={s.id}
                onClick={() => setSelected(s.id)}
                className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition ${selected === s.id ? 'bg-[var(--ds-gradient-primary)] text-[var(--ds-text-inverse)] shadow-[0_0_0_1px_rgba(242,56,104,0.25)]' : 'bg-[var(--ds-surface)] text-[var(--ds-text-secondary)]'}`}
              >
                {s.label}
              </button>
            ))}
            <button onClick={() => setCreateOpen(true)} className="px-3 py-1.5 rounded-full text-xs bg-[var(--ds-surface)] text-[var(--ds-accent)] whitespace-nowrap">
              + New
            </button>
          </div>

          {selectedCollection && (
            <div className="bg-[var(--ds-surface)] rounded-2xl p-4 border border-[var(--ds-border)] flex items-center gap-2 md:gap-3">
              <button onClick={() => setSelected(SPECIAL.all)} className="p-2 rounded-full hover:bg-[var(--ds-surface-elevated)]" aria-label="Back">
                <BackIcon size="base" />
              </button>
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-[var(--ds-surface)] flex-shrink-0">
                {items.find(i => i.collectionIds.includes(selectedCollection.id))?.thumbnail ? (
                  <img src={items.find(i => i.collectionIds.includes(selectedCollection.id))!.thumbnail} alt="" className="w-full h-full object-cover" />
                ) : (
                  <FolderIcon size="xl" className="m-auto mt-4 text-[var(--ds-text-muted)]" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-lg font-bold">{selectedCollection.name}</h2>
                {selectedCollection.description && <p className="text-xs text-[var(--ds-text-muted)]">{selectedCollection.description}</p>}
                <p className="text-xs text-[var(--ds-text-muted)] mt-0.5">{visibleItems.length} items</p>
              </div>
              <Button variant="secondary" onClick={() => { setRenameTarget(selectedCollection); setRenameName(selectedCollection.name) }} className="text-xs px-3 py-1.5">
                Edit
              </Button>
            </div>
          )}

          {visibleItems.length === 0 ? (
            <EmptyState title={emptyTitle} desc={emptyDesc} action={<Button onClick={() => navigate('/explore')}>Discover content</Button>} />
          ) : view === 'grid' ? (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 max-md:gap-1">
              {visibleItems.map(item => (
                <div key={item.id} className="group relative bg-[var(--ds-surface)] rounded-lg md:rounded-2xl overflow-hidden border border-[var(--ds-border)] hover:border-[var(--ds-border)] transition">
                  <div className="relative aspect-[4/5] cursor-pointer" onClick={() => openItem(item)}>
                    <img src={item.thumbnail} alt="" className="w-full h-full object-cover group-hover:scale-105 transition" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    {item.mediaType === 'video' && (
                      <div className="absolute top-2 right-2 bg-black/60 text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
                        <PlayIcon size="xs" /> {item.duration}
                      </div>
                    )}
                    {item.mediaType === 'photo' && (
                      <div className="absolute top-2 right-2 bg-black/60 text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
                        <FormImageIcon size="xs" /> Album
                      </div>
                    )}
                    {item.favorite && (
                      <div className="absolute top-2 left-2 bg-[var(--ds-gradient-primary)] text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-1 shadow-[0_0_0_1px_rgba(242,56,104,0.25)]">
                        <LikeIcon size="xs" className="fill-white" /> Fav
                      </div>
                    )}
                    {collectionName(item.collectionIds) && (
                      <div className="absolute bottom-2 left-2 bg-black/60 text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-1">
                        <FolderIcon size="xs" /> {collectionName(item.collectionIds)}
                      </div>
                    )}
                    {/* hover overlay */}
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                      <button onClick={e => { e.stopPropagation(); openItem(item) }} className="w-9 h-9 rounded-full bg-[var(--ds-bg)]/40 flex items-center justify-center hover:bg-[var(--ds-surface-elevated)]" aria-label="Open">
                        <PlayIcon size="md" />
                      </button>
                      <button onClick={e => { e.stopPropagation(); toggleFavorite(item.id) }} className="w-9 h-9 rounded-full bg-[var(--ds-bg)]/40 flex items-center justify-center hover:bg-[var(--ds-surface-elevated)]" aria-label="Favorite">
                        <LikeIcon size="md" className={item.favorite ? 'fill-[var(--ds-accent)] text-[var(--ds-accent)]' : ''} />
                      </button>
                      <button onClick={e => { e.stopPropagation(); setAddToCollectionItem(item) }} className="w-9 h-9 rounded-full bg-[var(--ds-bg)]/40 flex items-center justify-center hover:bg-[var(--ds-surface-elevated)]" aria-label="Add to collection">
                        <FolderPlusIcon size="md" />
                      </button>
                      <button onClick={e => { e.stopPropagation(); handleShare(item) }} className="w-9 h-9 rounded-full bg-[var(--ds-bg)]/40 flex items-center justify-center hover:bg-[var(--ds-surface-elevated)]" aria-label="Share">
                        <ShareIcon size="md" />
                      </button>
                      <button onClick={e => { e.stopPropagation(); removeSaved(item.id) }} className="w-9 h-9 rounded-full bg-[var(--ds-bg)]/40 flex items-center justify-center hover:bg-[var(--ds-surface-elevated)]" aria-label="Remove">
                        <FormDeleteIcon size="md" />
                      </button>
                    </div>
                  </div>
                  <div className="p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Avatar src={item.creator.avatar} size={24} alt={item.creator.name} />
                      <span className="text-xs font-medium truncate">@{item.creator.username}</span>
                    </div>
                    <p className="text-sm line-clamp-2 mb-1">{item.caption}</p>
                    <div className="flex items-center justify-between text-xs text-[var(--ds-text-muted)]">
                      <span>{item.views.toLocaleString()} views</span>
                      <span>{item.savedAt}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {visibleItems.map(item => (
                <div key={item.id} className="flex gap-3 p-3 bg-[var(--ds-surface)] rounded-lg md:rounded-2xl border border-[var(--ds-border)] hover:border-[var(--ds-border)] transition">
                  <div className="relative w-24 aspect-[4/5] rounded-xl overflow-hidden flex-shrink-0 cursor-pointer" onClick={() => openItem(item)}>
                    <img src={item.thumbnail} alt="" className="w-full h-full object-cover" />
                    {item.mediaType === 'video' && (
                      <span className="absolute bottom-1 right-1 bg-black/70 text-[9px] px-1 rounded flex items-center gap-0.5">
                        <PlayIcon size="xs" /> {item.duration}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Avatar src={item.creator.avatar} size={20} alt={item.creator.name} />
                      <span className="text-xs font-medium">@{item.creator.username}</span>
                      {item.creator.verified && <BadgeCheckIcon />}
                      <span className="text-xs text-[var(--ds-text-muted)]">· {item.savedAt}</span>
                      {item.favorite && <LikeIcon size="xs" color="accent" className="fill-[var(--ds-accent)]" />}
                    </div>
                    <p className="text-sm line-clamp-1">{item.caption}</p>
                    <div className="flex items-center gap-2 mt-1 text-xs text-[var(--ds-text-muted)]">
                      <span className="capitalize">{item.mediaType}</span>
                      <span>· {item.views.toLocaleString()} views</span>
                      {collectionName(item.collectionIds) && (
                        <span className="flex items-center gap-1"><FolderIcon size="xs" /> {collectionName(item.collectionIds)}</span>
                      )}
                    </div>
                  </div>
                  <div className="relative">
                    <button onClick={() => setListMenuOpen(listMenuOpen === item.id ? null : item.id)} className="p-2 rounded-full hover:bg-[var(--ds-surface-elevated)] text-[var(--ds-text-muted)]" aria-label="More options">
                      <MoreIcon size="md" />
                    </button>
                    {listMenuOpen === item.id && (
                      <div className="absolute right-0 top-9 bg-[var(--ds-surface-elevated)] rounded-xl shadow-lg py-1 z-30 w-40 border border-[var(--ds-border)]">
                        <button onClick={() => { openItem(item); setListMenuOpen(null) }} className="w-full flex items-center gap-2 text-left px-3 py-2 text-sm hover:bg-[var(--ds-surface)]">
                          <PlayIcon size="sm" /> Open
                        </button>
                        <button onClick={() => { toggleFavorite(item.id); setListMenuOpen(null) }} className="w-full flex items-center gap-2 text-left px-3 py-2 text-sm hover:bg-[var(--ds-surface)]">
                          <LikeIcon size="sm" /> {item.favorite ? 'Unfavorite' : 'Favorite'}
                        </button>
                        <button onClick={() => { setAddToCollectionItem(item); setListMenuOpen(null) }} className="w-full flex items-center gap-2 text-left px-3 py-2 text-sm hover:bg-[var(--ds-surface)]">
                          <FolderPlusIcon size="sm" /> Add to collection
                        </button>
                        <button onClick={() => { handleShare(item); setListMenuOpen(null) }} className="w-full flex items-center gap-2 text-left px-3 py-2 text-sm hover:bg-[var(--ds-surface)]">
                          <ShareIcon size="sm" /> Share
                        </button>
                        <button onClick={() => { removeSaved(item.id); setListMenuOpen(null) }} className="w-full flex items-center gap-2 text-left px-3 py-2 text-sm hover:bg-[var(--ds-surface)] text-[var(--ds-error)]">
                          <FormDeleteIcon size="sm" /> Remove
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create collection dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Create collection">
        <div className="space-y-3">
          <input
            value={newCollectionName}
            onChange={e => setNewCollectionName(e.target.value)}
            placeholder="Collection name"
            className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
          />
          <input
            value={newCollectionDesc}
            onChange={e => setNewCollectionDesc(e.target.value)}
            placeholder="Description (optional)"
            className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={createCollection} disabled={!newCollectionName.trim()}>Create</Button>
          </div>
        </div>
      </Dialog>

      {/* Rename collection dialog */}
      <Dialog open={!!renameTarget} onClose={() => setRenameTarget(null)} title="Rename collection">
        <div className="space-y-3">
          <input
            value={renameName}
            onChange={e => setRenameName(e.target.value)}
            className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRenameTarget(null)}>Cancel</Button>
            <Button onClick={renameCollection} disabled={!renameName.trim()}>Save</Button>
          </div>
        </div>
      </Dialog>

      {/* Delete collection confirmation */}
      <Dialog open={!!deleteCollectionTarget} onClose={() => setDeleteCollectionTarget(null)} title="Delete collection?">
        <p className="text-sm text-[var(--ds-text-secondary)] mb-4">Posts will remain in All saved. This cannot be undone.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteCollectionTarget(null)}>Cancel</Button>
          <Button variant="danger" onClick={() => deleteCollection(deleteCollectionTarget!.id)}>Delete</Button>
        </div>
      </Dialog>

      {/* Add to collection */}
      <Dialog open={!!addToCollectionItem} onClose={() => setAddToCollectionItem(null)} title="Add to collection">
        <div className="space-y-2">
          {collections.length === 0 && (
            <p className="text-sm text-[var(--ds-text-muted)]">No collections yet. Create one first.</p>
          )}
          {collections.map(c => (
            <button
              key={c.id}
              onClick={() => addToCollection(addToCollectionItem!.id, c.id)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--ds-surface)] hover:bg-[var(--ds-surface-elevated)] text-sm"
            >
              <span className="flex items-center gap-2"><FolderIcon size="sm" /> {c.name}</span>
              {addToCollectionItem?.collectionIds.includes(c.id) && <FormCheckIcon size="sm" color="success" />}
            </button>
          ))}
          {addToCollectionItem && addToCollectionItem.collectionIds.length > 0 && (
            <div className="pt-2 border-t border-[var(--ds-border)]">
              <p className="text-xs text-[var(--ds-text-muted)] mb-1">Remove from collection</p>
              {addToCollectionItem.collectionIds.map(cid => {
                const c = collections.find(col => col.id === cid)
                if (!c) return null
                return (
                  <button
                    key={cid}
                    onClick={() => removeFromCollection(addToCollectionItem.id, cid)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--ds-surface)] hover:bg-[var(--ds-surface-elevated)] text-sm text-[var(--ds-error)]"
                  >
                    <span className="flex items-center gap-2"><FolderIcon size="sm" /> {c.name}</span>
                    <FormCloseIcon size="sm" />
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </Dialog>
    </div>
  )
}

function useMemoItems(
  items: SavedItem[],
  collections: Collection[],
  selected: string,
  search: string,
  sort: string,
  typeFilter: string
): SavedItem[] {
  let list = [...items]

  // collection / special filter
  if (selected === SPECIAL.favorites) list = list.filter(i => i.favorite)
  else if (selected === SPECIAL.recent) list = list.filter(i => (Date.now() - i.savedTs) < 86400000 * 3)
  else if (selected === SPECIAL.videos) list = list.filter(i => i.mediaType === 'video')
  else if (selected === SPECIAL.photos) list = list.filter(i => i.mediaType === 'photo')
  else if (selected !== SPECIAL.all) list = list.filter(i => i.collectionIds.includes(selected))

  // type filter
  if (typeFilter === 'video') list = list.filter(i => i.mediaType === 'video')
  else if (typeFilter === 'photo') list = list.filter(i => i.mediaType === 'photo')
  else if (typeFilter === 'favorites') list = list.filter(i => i.favorite)

  // search
  const q = search.trim().toLowerCase()
  if (q) {
    list = list.filter(i => {
      const colNames = i.collectionIds.map(cid => collections.find(c => c.id === cid)?.name || '').join(' ')
      return (
        i.caption.toLowerCase().includes(q) ||
        i.creator.username.toLowerCase().includes(q) ||
        i.creator.name.toLowerCase().includes(q) ||
        i.hashtags.some(h => h.toLowerCase().includes(q)) ||
        colNames.toLowerCase().includes(q)
      )
    })
  }

  // sort
  if (sort === 'recent') list.sort((a, b) => b.savedTs - a.savedTs)
  else if (sort === 'oldest') list.sort((a, b) => a.savedTs - b.savedTs)
  else if (sort === 'views') list.sort((a, b) => b.views - a.views)
  else if (sort === 'uploaded') list.sort((a, b) => (a.uploadedAt < b.uploadedAt ? 1 : -1))

  return list
}

function BadgeCheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--ds-accent-2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}