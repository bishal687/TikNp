import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

const nav = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/admin', label: 'Admin Centres' },
  { to: '/users', label: 'Users' },
  { to: '/gifts', label: 'Gifts' },
  { to: '/payments', label: 'Payments' },
  { to: '/finance', label: 'Finance' },
  { to: '/creator-earnings', label: 'Creator Earnings' },
  { to: '/withdrawals', label: 'Withdrawals' },
  { to: '/reconciliation', label: 'Reconciliation' },
  { to: '/audit', label: 'Audit Logs' },
  { to: '/roles-permissions', label: 'Roles & Permissions' },
  { to: '/settings', label: 'Settings' },
]

export default function AdminDashboardLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  return (
    <div className="flex min-h-screen bg-slate-900 text-slate-100">
      <aside className="w-64 bg-slate-800 border-r border-slate-700 p-4 hidden md:block">
        <div className="font-bold text-lg mb-4">TikNP Admin</div>
        <nav className="space-y-1">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => `block px-3 py-2 rounded ${isActive ? 'bg-slate-700 text-white' : 'hover:bg-slate-700/50'}`}>
              {n.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="flex-1 flex flex-col">
        <header className="h-14 bg-slate-800 border-b border-slate-700 flex items-center justify-between px-4">
          <div className="font-semibold">Administration</div>
          <div className="flex items-center gap-3">
            <span className="text-sm">{user?.username}</span>
            <button onClick={() => { logout(); navigate('/login') }} className="text-sm text-red-400">Logout</button>
          </div>
        </header>
        <main className="flex-1 p-4">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
