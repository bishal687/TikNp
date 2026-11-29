locals { environment = "production" tags = { project = "tiknp", environment = local.environment } }
# Production: HA, strict RBAC/network policies, audited applies, remote locked state; no applies in Prompt 2.
