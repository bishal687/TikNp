import { Routes, Route, Navigate } from 'react-router-dom'
import { SpatialExperience } from './components/SpatialExperience'
import RequireAdmin from './components/RequireAdmin'
import AdminDashboardLayout from './layouts/AdminDashboardLayout'
import AdminLogin from './pages/Login'
import AdminDashboard from './pages/Dashboard'
import AdminUsers from './pages/Users'
import AdminGifts from './pages/Gifts'
import AdminPayments from './pages/Payments'
import AdminFinance from './pages/Finance'
import AdminCreatorEarnings from './pages/CreatorEarnings'
import AdminWithdrawals from './pages/Withdrawals'
import AdminReconciliation from './pages/Reconciliation'
import AdminAuditLogs from './pages/AuditLogs'
import AdminRolesPermissions from './pages/RolesPermissions'
import AdminSettings from './pages/Settings'
import Admin from './pages/Admin'
import AdminSearchIntelligence from './pages/SearchIntelligence'
import CRMCenter from './pages/CRMCenter'
import SecurityCenter from './pages/SecurityCenter'
import AdminCommunications from './pages/AdminCommunications'
import AdminInfrastructure from './pages/AdminInfrastructure'
import AdminAnalytics from './pages/AdminAnalytics'
import AdminAdvertising from './pages/AdminAdvertising'
import AdminPartnerships from './pages/AdminPartnerships'
import AdminDiscovery from './pages/AdminDiscovery'
import AdminPlatformPerformance from './pages/AdminPlatformPerformance'
import UserManagement from './pages/UserManagement'
import ContentModeration from './pages/ContentModeration'
import ReportsAppeals from './pages/ReportsAppeals'
import CoinTxMgmt from './pages/CoinTxMgmt'
import PayoutMgmt from './pages/PayoutMgmt'
import AuditLog from './pages/AuditLog'
import VideoManagement from './pages/VideoManagement'
import SupportCenter from './pages/SupportCenter'
import ProcurementCenter from './pages/ProcurementCenter'
import BusinessOpsCenter from './pages/BusinessOpsCenter'
import LegalOpsCenter from './pages/LegalOpsCenter'
import AdminHR from './pages/AdminHR'
import ReleaseOpsCenter from './pages/ReleaseOpsCenter'
import SreCenter from './pages/SreCenter'
import AiOpsCenter from './pages/AiOpsCenter'
import NepalMarketCenter from './pages/NepalMarketCenter'
import FinanceCenter from './pages/FinanceCenter'
import AdminGovernance from './pages/AdminGovernance'
import DatabaseCenter from './pages/DatabaseCenter'

export default function App() {
  return (
    <>
      <SpatialExperience />
      <Routes>
      <Route path="/login" element={<AdminLogin />} />
      <Route element={<RequireAdmin />}>
      <Route path="/" element={<AdminDashboardLayout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="gifts" element={<AdminGifts />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="finance" element={<AdminFinance />} />
        <Route path="creator-earnings" element={<AdminCreatorEarnings />} />
        <Route path="withdrawals" element={<AdminWithdrawals />} />
        <Route path="reconciliation" element={<AdminReconciliation />} />
        <Route path="moderation" element={<AdminAuditLogs />} />
        <Route path="audit" element={<AdminAuditLogs />} />
        <Route path="roles-permissions" element={<AdminRolesPermissions />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>

      {/* Admin centres moved from apps/user */}
      <Route path="/admin" element={<Admin />} />
      <Route path="/admin/search-intelligence" element={<AdminSearchIntelligence />} />
      <Route path="/admin/crm" element={<CRMCenter />} />
      <Route path="/admin/security" element={<SecurityCenter />} />
      <Route path="/admin/communications" element={<AdminCommunications />} />
      <Route path="/admin/infrastructure" element={<AdminInfrastructure />} />
      <Route path="/admin/analytics" element={<AdminAnalytics />} />
      <Route path="/admin/advertising" element={<AdminAdvertising />} />
      <Route path="/admin/partnerships" element={<AdminPartnerships />} />
      <Route path="/admin/discovery" element={<AdminDiscovery />} />
      <Route path="/admin/performance" element={<AdminPlatformPerformance />} />
      <Route path="/admin/users" element={<UserManagement />} />
      <Route path="/admin/moderation" element={<ContentModeration />} />
      <Route path="/admin/reports" element={<ReportsAppeals />} />
      <Route path="/admin/coins" element={<CoinTxMgmt />} />
      <Route path="/admin/payouts" element={<PayoutMgmt />} />
      <Route path="/admin/audit" element={<AuditLog />} />
      <Route path="/admin/videos" element={<VideoManagement />} />
      <Route path="/admin/support" element={<SupportCenter />} />
      <Route path="/admin/procurement" element={<ProcurementCenter />} />
      <Route path="/admin/business-ops" element={<BusinessOpsCenter />} />
      <Route path="/admin/legal-ops" element={<LegalOpsCenter />} />
      <Route path="/admin/hr" element={<AdminHR />} />
      <Route path="/admin/release-ops" element={<ReleaseOpsCenter />} />
      <Route path="/admin/sre" element={<SreCenter />} />
      <Route path="/admin/ai-ops" element={<AiOpsCenter />} />
      <Route path="/admin/nepal-market" element={<NepalMarketCenter />} />
      <Route path="/admin/finance" element={<FinanceCenter />} />
      <Route path="/admin/governance" element={<AdminGovernance />} />
      <Route path="/admin/database" element={<DatabaseCenter />} />

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
      </Routes>
    </>
  )
}