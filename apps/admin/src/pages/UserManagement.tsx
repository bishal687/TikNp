import { users } from '../data/demo'
import { Avatar } from '../components/ui'
export default function UserManagement() {
  return (
    <div className="p-4 md:p-6">
      <h1 className="tn-display font-bold tracking-tight mb-4 bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">User management (demo)</h1>
      <div className="bg-[var(--ds-glass)] rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-[var(--ds-glass)]"><tr><th className="text-left p-3">User</th><th className="text-left p-3">Followers</th><th className="text-left p-3">Status</th><th className="text-left p-3">Actions</th></tr></thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-t border-[var(--ds-border)]">
                <td className="p-3 flex items-center gap-2"><Avatar src={u.avatar} size={28} />@{u.username}</td>
                <td className="p-3">{u.followers}</td>
                <td className="p-3"><span className="text-xs bg-green-500/20 text-green-300 px-2 py-0.5 rounded-full">active</span></td>
                <td className="p-3"><button className="text-xs text-red-400">Suspend (demo)</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
