# TikNP Terraform foundation (Prompt 2)

**Status:** Scaffolding only. **No cloud resources provisioned. No provider credentials configured. No applies executed.**

## Goals
- Establish repeatable module/env layout aligned with `docs/live-infrastructure/CLOUD_PROVIDER_ABSTRACTION.md`.
- Separate concerns: network, Kubernetes cluster, streaming node pools, observability primitives (provider-implemented later).

## Structure
- `modules/*` — provider-neutral variable/output contracts (stubs).
- `providers/example` — placeholder showing where provider-specific implementations live (not wired).
- `envs/{dev,staging,production}` — environment roots with isolated state backends to be configured later.

## Safety gates (must hold before any apply)
1. Explicit approval and selected provider/region.
2. Remote state + locking configured per environment.
3. Budget/spend limits and provisioning enablement defined (control plane, future stage).
4. `terraform plan` reviewed; no production applies without change control.

## Commands (validation only, when Terraform installed)
- `terraform fmt -recursive infrastructure/terraform`
- `terraform -chdir=infrastructure/terraform/envs/dev init -backend=false` (syntax/init checks as configured)
- `terraform -chdir=infrastructure/terraform/envs/dev validate`
