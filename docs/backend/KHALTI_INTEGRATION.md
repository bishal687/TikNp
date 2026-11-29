# Khalti Integration

## Flow
1. Create purchase order (`POST /wallet/purchases`).
2. Initiate Khalti (`POST /wallet/purchases/:orderId/khalti`) → server calls Khalti ePayment initiate API with sandbox/production secret key. Returns `payment_url`.
3. Frontend redirects user to `payment_url`.
4. After payment, Khalti redirects to `return_url` with `pidx` query param.
5. Frontend calls `POST /wallet/purchases/:orderId/verify` with `{ provider: 'khalti' }`.
6. Server calls Khalti lookup API and verifies status=Completed, purchase_order_id match, total_amount match (in paisa).
7. On success, transition order to SUCCESS and credit wallet (idempotent).

## Configuration (env)
- `KHALTI_SECRET_KEY` (server only)
- `KHALTI_PUBLIC_KEY`
- `KHALTI_INITIATE_URL` (default sandbox)
- `KHALTI_LOOKUP_URL` (default sandbox)
- `APP_BASE_URL`, `API_BASE_URL`

## Security
- Secret key never exposed to frontend.
- Verification is server-side; frontend redirect alone never grants coins.
- Amount and reference verified against the stored order.
- Duplicate callbacks handled via idempotency.
