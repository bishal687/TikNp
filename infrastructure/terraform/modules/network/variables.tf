variable "project" { type = string description = "Project identifier" default = "tiknp" }
variable "environment" { type = string description = "dev|staging|production" }
variable "region" { type = string description = "Provider region (abstracted)" default = "" }
variable "tags" { type = map(string) description = "Common resource tags/labels" default = {} }
output "network_contract" { value = { project = var.project environment = var.environment region = var.region } description = "Placeholder output for provider implementations" }
