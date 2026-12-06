locals { environment = "staging" tags = { project = "avyra", environment = local.environment } }
# Staging: separate state/workspace, reduced quotas/budgets; no applies without approval.
