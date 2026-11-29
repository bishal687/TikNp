# Khalti Sandbox Setup

## Required environment variables
- KHALTI_SECRET_KEY
- KHALTI_PUBLIC_KEY
- KHALTI_INITIATE_URL
- KHALTI_LOOKUP_URL
- APP_BASE_URL
- API_BASE_URL

## Sandbox configuration
Use Khalti sandbox credentials from the Khalti merchant dashboard. Do not commit real secrets.

## Verification flow
1. User selects a coin package.
2. Backend creates a pending purchase order.
3. Backend initiates Khalti payment using KHALTI_SECRET_KEY.
4. User completes payment in Khalti sandbox.
5. Backend verifies the transaction using KHALTI_LOOKUP_URL.
6. Wallet is credited exactly once.
7. Purchase history is updated.

## Evidence required
- Sandbox transaction reference.
- Backend verification response.
- Wallet balance before and after.
- Ledger entry.

## Status
BLOCKED until valid sandbox credentials are provided.
