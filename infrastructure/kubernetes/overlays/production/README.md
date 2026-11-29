# Production overlay (foundation placeholders)
- **Not production-ready** without: real secrets management, ingress/TLS, WebRTC UDP/TURN networking, observability, backups, RBAC review, PDB/HPA tuning, and load testing.
- Replace `CORS_ORIGINS` and all endpoint/domain values.
- Ensure MediaMTX `webrtcIPs`, auth hooks, and ICE/TURN configuration are set via secure, env-specific config (do not commit secrets).
