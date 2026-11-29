variable "environment" { type = string }
variable "enable_managed_prometheus" { type = bool default = false }
variable "enable_managed_grafana" { type = bool default = false }
variable "tags" { type = map(string) default = {} }
