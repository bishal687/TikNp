# Creator Earnings API

Base path: `/api/v1/creator/earnings`. All endpoints require authentication (creator).

## Endpoints
- `GET /summary` — `{ totalGiftCoinsReceived, totalGiftsReceived, liveSessionsWithGifts, allocatedEarningsCoins, availableForWithdrawalCoins, pendingAllocationCount, revenuePolicyStatus: 'pending_approval', note }`.
- `GET /transactions` — cursor pagination, optional `status` filter.
- `GET /transactions/:id` — single record.
- `GET /live/:sessionId` — sources for a session.
- `GET /pending` — pending-policy records.
- `GET /export` — CSV download.

## Notes
- Allocated/available earnings are 0 until the creator revenue percentage is approved.
- Gift coins are reported separately from earnings.
