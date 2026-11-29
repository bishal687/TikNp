# Wallet API

Base path: `/api/v1/wallet`. All endpoints require authentication.

Response envelope: `{ success, message, data }`.

## Endpoints

### GET /api/v1/wallet
Returns `{ balance, currency: 'coins', status, walletId }`.

### GET /api/v1/wallet/packages
Returns active coin packages: `{ id, name, coins, bonusCoins, totalCoins, priceNpr, description }[]`.

### POST /api/v1/wallet/purchases
Body: `{ packageId, provider ('khalti'|'esewa'), idempotencyKey }`.
Returns order DTO: `{ orderId, status, provider, amountNpr, feeNpr, netNpr, coinsToGrant, providerReference, redirectUrl, createdAt, verifiedAt }`.

### POST /api/v1/wallet/purchases/:orderId/khalti
Initiates Khalti payment. Returns `{ pidx, paymentUrl, orderId }`.

### POST /api/v1/wallet/purchases/:orderId/esewa
Initiates eSewa payment. Returns `{ formUrl, fields, orderId }` (client posts `fields` to `formUrl`).

### POST /api/v1/wallet/purchases/:orderId/verify
Body: `{ provider, data? }`. Verifies payment server-side and credits wallet. Returns `{ status, credited?, alreadyCredited? }`.

### GET /api/v1/wallet/purchases/:orderId
Returns order status.

### GET /api/v1/wallet/transactions
Query: `cursor`, `limit`, `type`. Returns `{ items[], pagination }`.

### GET /api/v1/wallet/transactions/:transactionId/receipt
Returns receipt details.
