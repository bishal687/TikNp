import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Shell } from '../components/Shell'
import { ProtectedRoute } from '../components/ProtectedRoute'
import Auth from '../pages/Auth'
import Feed from '../pages/Feed'
import { LiveDiscoveryPage } from '../features/live/pages/LiveDiscoveryPage'
import { LiveParticipantRoom } from '../features/live/LiveParticipantRoom'
import { LiveCreatorStudioPage } from '../features/live/pages/LiveCreatorStudioPage'
import LiveQuickStartPage from '../features/live/pages/LiveQuickStartPage'
import FollowingList from '../pages/FollowingList'
import Explore from '../pages/Explore'
import Search from '../pages/Search'
import Profile from '../pages/Profile'
import EditProfile from '../pages/EditProfile'
import Followers from '../pages/Followers'
import Create from '../pages/Create'
import { CreateSessionProvider } from '../features/create/workflow/CreateSessionProvider'
import EditPost from '../pages/EditPost'
import Comments from '../pages/Comments'
import VideoDetail from '../pages/VideoDetail'
import Notifications from '../pages/Notifications'
import SoundDetail from '../pages/SoundDetail'
import Messages from '../pages/Messages'
import MessageRequests from '../pages/MessageRequests'
import Wallet from '../pages/Wallet'
import TransactionHistory from '../pages/TransactionHistory'
import CoinRecharge from '../pages/CoinRecharge'
import PaymentReview from '../pages/PaymentReview'
import PaymentResult from '../pages/PaymentResult'
import PaymentHistory from '../pages/PaymentHistory'
import TxDetail from '../pages/TxDetail'
import { ToastProvider } from '../components/wallet/ToastProvider'
import GiftCatalog from '../pages/GiftCatalog'
import Earnings from '../pages/Earnings'
import PayoutHistory from '../pages/PayoutHistory'
import Withdrawal from '../pages/Withdrawal'
import Settings from '../pages/Settings'
import AppearanceSettings from '../pages/AppearanceSettings'
import PageDesignSettings from '../pages/PageDesignSettings'
import Blocked from '../pages/Blocked'
import ReportUser from '../pages/ReportUser'
import Guidelines from '../pages/Guidelines'
import PrivacySecurity from '../pages/PrivacySecurity'
import Security from '../pages/Security'
import Studio from '../pages/Studio'
import Saved from '../pages/Saved'
import Hashtag from '../pages/Hashtag'
import Help from '../pages/Help'
import ContentAnalytics from '../pages/ContentAnalytics'
import Drafts from '../pages/Drafts'

/** Mobile goes straight to the quick-start preview flow; desktop keeps the full studio. */
function LiveGoLiveEntry() {
  const [isMobile, setIsMobile] = useState<boolean | null>(null)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)')
    const update = () => setIsMobile(mq.matches)
    update()
    mq.addEventListener?.('change', update)
    return () => mq.removeEventListener?.('change', update)
  }, [])
  if (isMobile === null) return null
  return isMobile ? <LiveQuickStartPage /> : <LiveCreatorStudioPage />
}

export default function App() {
  return (
    <Routes>
      <Route path="/auth" element={<Auth />} />
      <Route path="/*" element={
        <Shell>
          <ToastProvider>
            <Routes>
            <Route path="/" element={<Feed />} />
            <Route path="/following" element={<Feed initialFeed="following" />} />
            <Route path="/following/:id?" element={<FollowingList />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/live" element={<LiveDiscoveryPage />} />
            <Route path="/live/studio" element={<ProtectedRoute><LiveGoLiveEntry /></ProtectedRoute>} />
            <Route path="/live/start" element={<ProtectedRoute><LiveQuickStartPage /></ProtectedRoute>} />
            <Route path="/live/:id" element={<LiveParticipantRoom />} />
            <Route path="/search" element={<Search />} />
            <Route path="/create" element={<ProtectedRoute><CreateSessionProvider><Create /></CreateSessionProvider></ProtectedRoute>} />
            <Route path="/drafts" element={<ProtectedRoute><Drafts /></ProtectedRoute>} />
            <Route path="/upload" element={<Navigate to="/create" replace />} />
            <Route path="/upload/edit" element={<ProtectedRoute><EditPost /></ProtectedRoute>} />
            <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
            <Route path="/sound/:id" element={<SoundDetail />} />
            <Route path="/inbox" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
            <Route path="/inbox/requests" element={<ProtectedRoute><MessageRequests /></ProtectedRoute>} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/profile/:id" element={<Profile />} />
            <Route path="/profile/edit" element={<EditProfile />} />
            <Route path="/saved" element={<ProtectedRoute><Saved /></ProtectedRoute>} />
            <Route path="/followers/:id?" element={<Followers />} />
            <Route path="/post/:id" element={<Comments />} />
            <Route path="/watch/:id" element={<VideoDetail />} />
            <Route path="/wallet" element={<ProtectedRoute><Wallet /></ProtectedRoute>} />
            <Route path="/wallet/transactions" element={<ProtectedRoute><TransactionHistory /></ProtectedRoute>} />
            <Route path="/wallet/recharge" element={<ProtectedRoute><CoinRecharge /></ProtectedRoute>} />
            <Route path="/wallet/payment" element={<ProtectedRoute><PaymentReview /></ProtectedRoute>} />
            <Route path="/wallet/payment/result" element={<PaymentResult />} />
            <Route path="/wallet/payment-history" element={<ProtectedRoute><PaymentHistory /></ProtectedRoute>} />
            <Route path="/wallet/tx/:id" element={<TxDetail />} />
            <Route path="/gifts" element={<GiftCatalog />} />
            <Route path="/earnings" element={<ProtectedRoute><Earnings /></ProtectedRoute>} />
            <Route path="/earnings/payouts" element={<ProtectedRoute><PayoutHistory /></ProtectedRoute>} />
            <Route path="/earnings/withdraw" element={<Withdrawal />} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/settings/appearance" element={<AppearanceSettings />} />
            <Route path="/settings/appearance/pages" element={<PageDesignSettings />} />
            <Route path="/settings/blocked" element={<Blocked />} />
            <Route path="/settings/report" element={<ReportUser />} />
            <Route path="/settings/guidelines" element={<Guidelines />} />
            <Route path="/settings/privacy" element={<PrivacySecurity />} />
            <Route path="/settings/security" element={<Security />} />
            <Route path="/studio" element={<ProtectedRoute><Studio /></ProtectedRoute>} />
            <Route path="/studio/analytics" element={<ContentAnalytics />} />
            <Route path="/hashtag/:tag" element={<Hashtag />} />
            <Route path="/help" element={<Help />} />
            <Route path="/terms" element={<Guidelines />} />
            <Route path="/privacy" element={<PrivacySecurity />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
        </Shell>
      } />
    </Routes>
  )
}