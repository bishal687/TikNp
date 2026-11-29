variable "region" { type = string default = "TBD" }
locals {
  environment = "dev"
  tags = { project = "tiknp", environment = local.environment }
}
# Module wiring added when provider implementation is approved and configured.
# module "network" { source = "../../modules/network" environment = local.environment region = var.region tags = local.tags }
