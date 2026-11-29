import { LiveParticipantProvider } from './contexts/LiveParticipantContext'
import { LiveRoomPage } from './pages/LiveRoomPage'

export function LiveParticipantRoom() {
  return (
    <LiveParticipantProvider>
      <LiveRoomPage />
    </LiveParticipantProvider>
  )
}
