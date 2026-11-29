variable "environment" { type = string }
variable "pool_role" { type = string description = "origin|webrtc|hls|turn|control" }
variable "min_size" { type = number default = 0 }
variable "max_size" { type = number default = 0 }
variable "instance_profile" { type = string default = null }
variable "labels" { type = map(string) default = {} }
variable "taints" { type = list(any) default = [] }
