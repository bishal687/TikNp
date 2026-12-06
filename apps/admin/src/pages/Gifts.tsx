import { useCallback, useEffect, useState } from 'react'
import { api } from '@avyra/shared'

type Tab = 'packages' | 'gifts' | 'categories' | 'audit'

const RARITIES = ['common', 'rare', 'epic', 'legendary', 'exclusive']

function useAdminData<T>(path: string, deps: any[] = []) {
  const [data, setData] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await api.get<{ data?: T[] } | T[]>(`/admin/catalog${path}`)
      const raw = (res as any)?.data ?? res
      setData(Array.isArray(raw) ? raw : [])
    } catch (e: any) { setError(e?.message ?? 'Failed to load'); setData([]) }
    finally { setLoading(false) }
  }, deps)
  useEffect(() => { void load() }, [load])
  return { data, loading, error, reload: load }
}

const input = 'w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 focus:border-pink-500 focus:outline-none'
const btn = 'rounded-lg bg-pink-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-pink-500 disabled:opacity-50'
const btnGhost = 'rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-xs font-medium text-slate-400">{label}</span>{children}</label>
}

function PackagesTab() {
  const { data: packages, loading, error, reload } = useAdminData<any>('/packages')
  const [form, setForm] = useState<any>({ name: '', coins: '', bonusCoins: '0', priceNpr: '', sortOrder: 0, isActive: true })
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const save = async () => {
    setBusy(true); setMsg(null)
    try {
      const body = { ...form, coins: Number(form.coins), bonusCoins: Number(form.bonusCoins), priceNpr: Number(form.priceNpr), sortOrder: Number(form.sortOrder) }
      if (editing) await api.patch(`/admin/catalog/packages/${editing}`, body)
      else await api.post('/admin/catalog/packages', body)
      setForm({ name: '', coins: '', bonusCoins: '0', priceNpr: '', sortOrder: 0, isActive: true })
      setEditing(null); setMsg('Saved'); void reload()
    } catch (e: any) { setMsg(e?.message ?? 'Save failed') }
    finally { setBusy(false) }
  }

  const toggle = async (p: any) => {
    try { await api.patch(`/admin/catalog/packages/${p.public_id}`, { isActive: !p.is_active }); void reload() }
    catch (e: any) { setMsg(e?.message ?? 'Update failed') }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4">
        <h3 className="mb-3 text-sm font-semibold">{editing ? 'Edit package' : 'New package'}</h3>
        <div className="grid gap-3">
          <Field label="Name"><input className={input} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Coins"><input type="number" min="1" className={input} value={form.coins} onChange={e => setForm({ ...form, coins: e.target.value })} /></Field>
            <Field label="Bonus"><input type="number" min="0" className={input} value={form.bonusCoins} onChange={e => setForm({ ...form, bonusCoins: e.target.value })} /></Field>
            <Field label="Price NPR"><input type="number" min="1" className={input} value={form.priceNpr} onChange={e => setForm({ ...form, priceNpr: e.target.value })} /></Field>
          </div>
          <div className="flex items-center gap-3">
            <Field label="Sort"><input type="number" className={input + ' w-24'} value={form.sortOrder} onChange={e => setForm({ ...form, sortOrder: e.target.value })} /></Field>
            <label className="mt-5 flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
          </div>
          {msg && <p className="text-xs text-amber-400">{msg}</p>}
          <div className="flex gap-2">
            <button className={btn} disabled={busy} onClick={save}>{editing ? 'Update' : 'Create'}</button>
            {editing && <button className={btnGhost} onClick={() => { setEditing(null); setForm({ name: '', coins: '', bonusCoins: '0', priceNpr: '', sortOrder: 0, isActive: true }) }}>Cancel</button>}
          </div>
        </div>
      </div>
      <div>
        {loading && <p className="text-sm text-slate-400">Loadingâ€¦</p>}
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="space-y-2">
          {packages.map((p: any) => (
            <div key={p.public_id} className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/40 px-3 py-2">
              <div>
                <p className="text-sm font-medium text-slate-100">{p.name}</p>
                <p className="text-xs text-slate-400">{Number(p.coins) + Number(p.bonus_coins ?? 0)} coins Â· NPR {Number(p.price_npr)} Â· +{Number(p.bonus_coins ?? 0)} bonus</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${p.is_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-600/40 text-slate-400'}`}>{p.is_active ? 'ACTIVE' : 'OFF'}</span>
                <button className={btnGhost} onClick={() => { setEditing(p.public_id); setForm({ name: p.name, coins: String(p.coins), bonusCoins: String(p.bonus_coins ?? 0), priceNpr: String(p.price_npr), sortOrder: p.sort_order ?? 0, isActive: p.is_active }) }}>Edit</button>
                <button className={btnGhost} onClick={() => void toggle(p)}>{p.is_active ? 'Deactivate' : 'Activate'}</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function GiftsTab({ categories }: { categories: any[] }) {
  const { data: gifts, loading, error, reload } = useAdminData<any>('/gifts')
  const [form, setForm] = useState<any>({ name: '', coinPrice: '', rarity: 'common', categoryId: '', isLimited: false, isActive: true, sortOrder: 0 })
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const save = async () => {
    setBusy(true); setMsg(null)
    try {
      const body = { ...form, coinPrice: Number(form.coinPrice), categoryId: form.categoryId ? Number(form.categoryId) : null, sortOrder: Number(form.sortOrder) }
      if (editing) await api.patch(`/admin/catalog/gifts/${editing}`, body)
      else await api.post('/admin/catalog/gifts', body)
      setForm({ name: '', coinPrice: '', rarity: 'common', categoryId: '', isLimited: false, isActive: true, sortOrder: 0 })
      setEditing(null); setMsg('Saved'); void reload()
    } catch (e: any) { setMsg(e?.message ?? 'Save failed') }
    finally { setBusy(false) }
  }

  const act = async (id: string, action: 'activate' | 'deactivate') => {
    try { await api.post(`/admin/catalog/gifts/${id}/${action}`); void reload() }
    catch (e: any) { setMsg(e?.message ?? 'Action failed') }
  }

  const del = async (g: any) => {
    if (!window.confirm(`Delete gift "${g.name}"? Referenced gifts cannot be deleted.`)) return
    try { await api.delete(`/admin/catalog/gifts/${g.public_id}`); void reload() }
    catch (e: any) { setMsg(e?.message ?? 'Delete failed') }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4">
        <h3 className="mb-3 text-sm font-semibold">{editing ? 'Edit gift' : 'New gift'}</h3>
        <div className="grid gap-3">
          <Field label="Name"><input className={input} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Coin price"><input type="number" min="1" className={input} value={form.coinPrice} onChange={e => setForm({ ...form, coinPrice: e.target.value })} /></Field>
            <Field label="Rarity">
              <select className={input} value={form.rarity} onChange={e => setForm({ ...form, rarity: e.target.value })}>
                {RARITIES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Category">
              <select className={input} value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })}>
                <option value="">None</option>
                {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Sort"><input type="number" className={input} value={form.sortOrder} onChange={e => setForm({ ...form, sortOrder: e.target.value })} /></Field>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-300">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.isLimited} onChange={e => setForm({ ...form, isLimited: e.target.checked })} /> Limited edition</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
          </div>
          {msg && <p className="text-xs text-amber-400">{msg}</p>}
          <div className="flex gap-2">
            <button className={btn} disabled={busy} onClick={save}>{editing ? 'Update' : 'Create'}</button>
            {editing && <button className={btnGhost} onClick={() => { setEditing(null); setForm({ name: '', coinPrice: '', rarity: 'common', categoryId: '', isLimited: false, isActive: true, sortOrder: 0 }) }}>Cancel</button>}
          </div>
        </div>
      </div>
      <div>
        {loading && <p className="text-sm text-slate-400">Loadingâ€¦</p>}
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="space-y-2">
          {gifts.map((g: any) => (
            <div key={g.public_id} className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/40 px-3 py-2">
              <div>
                <p className="text-sm font-medium text-slate-100">{g.name} <span className="text-[10px] uppercase text-slate-400">{g.rarity}</span>{g.is_limited && <span className="ml-1 text-[10px] font-bold text-pink-400">LIMITED</span>}</p>
                <p className="text-xs text-slate-400">{Number(g.coin_price)} coins</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${g.is_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-600/40 text-slate-400'}`}>{g.is_active ? 'ACTIVE' : 'OFF'}</span>
                <button className={btnGhost} onClick={() => { setEditing(g.public_id); setForm({ name: g.name, coinPrice: String(g.coin_price), rarity: g.rarity ?? 'common', categoryId: g.category_id ? String(g.category_id) : '', isLimited: !!g.is_limited, isActive: g.is_active, sortOrder: g.sort_order ?? 0 }) }}>Edit</button>
                <button className={btnGhost} onClick={() => void act(g.public_id, g.is_active ? 'deactivate' : 'activate')}>{g.is_active ? 'Off' : 'On'}</button>
                <button className={btnGhost} onClick={() => void del(g)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function CategoriesTab() {
  const { data: cats, loading, error, reload } = useAdminData<any>('/categories')
  const [form, setForm] = useState<any>({ name: '', slug: '', description: '', sortOrder: 0, isActive: true })
  const [editing, setEditing] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const save = async () => {
    setMsg(null)
    try {
      const body = { ...form, sortOrder: Number(form.sortOrder) }
      if (editing) await api.patch(`/admin/catalog/categories/${editing}`, body)
      else await api.post('/admin/catalog/categories', body)
      setForm({ name: '', slug: '', description: '', sortOrder: 0, isActive: true })
      setEditing(null); setMsg('Saved'); void reload()
    } catch (e: any) { setMsg(e?.message ?? 'Save failed') }
  }

  const del = async (c: any) => {
    if (!window.confirm(`Delete category "${c.name}"?`)) return
    try { await api.delete(`/admin/catalog/categories/${c.public_id}`); void reload() }
    catch (e: any) { setMsg(e?.message ?? 'Delete failed') }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4">
        <h3 className="mb-3 text-sm font-semibold">{editing ? 'Edit category' : 'New category'}</h3>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Name"><input className={input} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Slug"><input className={input} value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} placeholder="auto" /></Field>
          </div>
          <Field label="Description"><input className={input} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></Field>
          <div className="flex items-center gap-3">
            <Field label="Sort"><input type="number" className={input + ' w-24'} value={form.sortOrder} onChange={e => setForm({ ...form, sortOrder: e.target.value })} /></Field>
            <label className="mt-5 flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
          </div>
          {msg && <p className="text-xs text-amber-400">{msg}</p>}
          <div className="flex gap-2">
            <button className={btn} onClick={save}>{editing ? 'Update' : 'Create'}</button>
            {editing && <button className={btnGhost} onClick={() => { setEditing(null); setForm({ name: '', slug: '', description: '', sortOrder: 0, isActive: true }) }}>Cancel</button>}
          </div>
        </div>
      </div>
      <div>
        {loading && <p className="text-sm text-slate-400">Loadingâ€¦</p>}
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="space-y-2">
          {cats.map((c: any) => (
            <div key={c.public_id} className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-800/40 px-3 py-2">
              <div>
                <p className="text-sm font-medium text-slate-100">{c.name} <span className="text-[10px] text-slate-500">/{c.slug}</span></p>
                <p className="text-xs text-slate-400">{c.description ?? ''}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${c.is_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-600/40 text-slate-400'}`}>{c.is_active ? 'ACTIVE' : 'OFF'}</span>
                <button className={btnGhost} onClick={() => { setEditing(c.public_id); setForm({ name: c.name, slug: c.slug, description: c.description ?? '', sortOrder: c.sort_order ?? 0, isActive: c.is_active }) }}>Edit</button>
                <button className={btnGhost} onClick={() => void del(c)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function AuditTab() {
  const [page, setPage] = useState(1)
  const { data: logs, loading, error } = useAdminData<any>(`/audit?page=${page}&limit=50`, [page])
  return (
    <div>
      {loading && <p className="text-sm text-slate-400">Loadingâ€¦</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="overflow-x-auto rounded-xl border border-slate-700">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-800/60 text-slate-400"><tr><th className="px-3 py-2">Time</th><th className="px-3 py-2">Actor</th><th className="px-3 py-2">Action</th><th className="px-3 py-2">Entity</th><th className="px-3 py-2">Ref</th></tr></thead>
          <tbody>
            {logs.map((l: any) => (
              <tr key={l.id} className="border-t border-slate-800 text-slate-300">
                <td className="px-3 py-2 whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</td>
                <td className="px-3 py-2">#{l.actor_id}</td>
                <td className="px-3 py-2 font-mono">{l.action}</td>
                <td className="px-3 py-2">{l.entity_type}</td>
                <td className="px-3 py-2 font-mono">{l.entity_ref}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex gap-2">
        <button className={btnGhost} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
        <span className="text-xs text-slate-400 self-center">Page {page}</span>
        <button className={btnGhost} disabled={logs.length < 50} onClick={() => setPage(p => p + 1)}>Next</button>
      </div>
    </div>
  )
}

export default function AdminGifts() {
  const [tab, setTab] = useState<Tab>('gifts')
  const { data: categories } = useAdminData<any>('/categories')
  const tabs: { id: Tab; label: string }[] = [
    { id: 'gifts', label: 'Gifts' }, { id: 'packages', label: 'Coin Packages' }, { id: 'categories', label: 'Categories' }, { id: 'audit', label: 'Audit Log' },
  ]
  return (
    <div className="p-6">
      <h1 className="mb-1 text-2xl font-bold text-slate-100">Catalog & Economy</h1>
      <p className="mb-4 text-sm text-slate-400">Manage gifts, coin packages, categories and audit history.</p>
      <div className="mb-4 flex gap-1 rounded-lg border border-slate-700 bg-slate-800/50 p-1">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${tab === t.id ? 'bg-pink-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>{t.label}</button>
        ))}
      </div>
      {tab === 'packages' && <PackagesTab />}
      {tab === 'gifts' && <GiftsTab categories={categories} />}
      {tab === 'categories' && <CategoriesTab />}
      {tab === 'audit' && <AuditTab />}
    </div>
  )
}

