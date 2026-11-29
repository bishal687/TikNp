# Production Payment Readiness

## Environment variables
- KHALTI_SECRET_KEY
- KHALTI_PUBLIC_KEY
- ESEWA_SECRET_KEY
- ESEWA_MERCHANT_CODE
- APP_BASE_URL
- API_BASE_URL
- WALLET_FEE_PERCENT

## Checklist
- [ ] Sandbox credentials configured
- [ ] Production credentials configured
- [ ] Callback URLs verified
- [ ] Webhook security configured
- [ ] Secret management (no committed secrets)
- [ ] Docker env separation
- [ ] Payment verification endpoints tested
- [ ] Idempotency verified

## Status
BLOCKED until provider credentials and verification are completed.
