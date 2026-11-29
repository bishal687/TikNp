variable "environment" { type = string }
variable "cluster_name" { type = string default = "tiknp-live" }
variable "kubernetes_version" { type = string default = null }
variable "network_contract" { type = any default = {} }
