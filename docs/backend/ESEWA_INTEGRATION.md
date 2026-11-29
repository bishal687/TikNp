# eSewa Integration

## Flow
1. Create purchase order.
2. Initiate eSewa (`POST /wallet/purchases/:orderId/esewa`) → server generates HMAC-SHA256 signature over `total_amount,transaction_uuid,product_code` and returns form fields + form URL.
3. Frontend POSTs the fields to eSewa (form submission).
4. eSewa redirects to `success_url` (backend callback) or `failure_url`.
5. Frontend/backend calls `POST /wallet/purchases/:orderId/verify` with `{ provider: 'esewa' }`.
6. Server calls eSewa status API and verifies status=COMPLETE, transaction_uuid match, total_amount match.
7. On success, transition to SUCCESS and credit wallet (idempotent).

## Signature
`base64(HMAC-SHA256(secret, "total_amount={n},transaction_uuid={uuid},product_code={code}"))`.

## Configuration (env)
- `ESEWA_MERCHANT_CODE` (default EPAYTEST sandbox)
- `ESEWA_SECRET_KEY`
- `ESEWA_FORM_URL`
- `ESEWA_STATUS_URL`
- `APP_BASE_URL`, `API_BASE_URL`

## Security
- Unsigned callbacks are not trusted; verification is server-side via status API.
- Secret key server-only.
- Amount and UUID verified against stored order.
- Duplicate callbacks handled via idempotency.
