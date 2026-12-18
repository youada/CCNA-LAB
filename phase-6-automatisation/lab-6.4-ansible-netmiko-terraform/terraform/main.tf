# Exemple déclaratif : on décrit l'ÉTAT désiré, Terraform calcule le plan (terraform plan / apply).
# Provider communautaire/Cisco pour IOS XE via RESTCONF (vérifiez la version sur registry.terraform.io).
terraform {
  required_providers {
    iosxe = {
      source = "CiscoDevNet/iosxe"
    }
  }
}

provider "iosxe" {
  username = var.username
  password = var.password
  url      = "https://10.10.99.1"
}

variable "username" { type = string }
variable "password" {
  type      = string
  sensitive = true
}

variable "vlans" {
  default = {
    10 = "USERS"
    20 = "STAFF"
    30 = "SERVERS"
    99 = "MGMT"
  }
}

resource "iosxe_vlan" "netcorp" {
  for_each = var.vlans
  vlan_id  = tonumber(each.key)
  name     = each.value
}
