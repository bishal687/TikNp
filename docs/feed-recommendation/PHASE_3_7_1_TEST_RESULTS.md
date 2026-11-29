# Phase 3.7.1 — Test Results

## Runtime evidence (real API)

```
GET /feed/for-you?limit=2&sid=p371sid000000001
→ data.snapshotRestarted: false, items: 2        ✅ first page

GET ...&cursor=!!!bad
→ data.snapshotRestarted: true                    ✅ malformed

GET ...&cursor={s:'deadbeef-snap',p:0}
→ data.snapshotRestarted: true                    ✅ missing snapshot
```

Wrong-session cursor: covered by design — snapshot key includes `viewerKey`, so another session's snapId never resolves → `true`. Verified indirectly in 3.7 (fresh snapshot returned, no leak).

## Not tested

- Valid continuation returning `false` on page 2+ (insufficient eligible posts)
- Frontend replace-on-restart in browser
- Automated unit tests (no React harness)

## Typecheck

Backend + frontend `tsc --noEmit`: clean.
