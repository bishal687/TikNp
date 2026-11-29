# Development overlay
- Single replicas, reduced requests.
- Use local cluster (kind/minikube) and port-forwarding; do not expose MediaMTX UDP publicly without explicit local networking setup.
- Create `tiknp-backend-secrets` (or prefixed name as applied) from `../../base/secrets.example.yaml` template with dev-only placeholder values.
