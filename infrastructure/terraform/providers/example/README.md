# Provider implementation placeholder

Concrete providers (e.g. `providers/aws`, `providers/hetzner`) should implement:
- network, kubernetes, streaming_node_pool, observability modules with consistent inputs/outputs
- secure credential references (no secrets in tfvars committed to git)
- environment-scoped backends and IAM/roles

Not wired in Prompt 2. No cloud accounts connected.
