# eSewa Sandbox Setup

## Required environment variables
- ESEWA_MERCHANT_CODE
- ESEWA_SECRET_KEY
- ESEWA_FORM_URL
- ESEWA_STATUS_URL
- APP_BASE_URL
- API_BASE_URL

## Sandbox configuration
Use eSewa test merchant code and secret. Do not commit real secrets.

## Verification flow
1. Backend creates a pending purchase order.
2. Backend generates the eSewa payment form data.
3. User completes payment in eSewa sandbox.
4. Backend verifies signature and transaction status.
5. Wallet is credited exactly once.
6. Purchase history is updated.

## Evidence required
- Sandbox transaction reference.
- Backend verification response.
- Wallet balance before and after.
- Ledger entry.

## Status
BLOCKED until valid sandbox credentials are provided.
