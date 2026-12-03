variable "name" {
  type    = string
  default = "sjhn-rota-trial"
}

variable "region" {
  type    = string
  default = "tor1"
}

variable "size" {
  type    = string
  default = "s-2vcpu-4gb"
}

variable "ssh_key_fingerprints" {
  description = "Fingerprints of existing SSH public keys uploaded to DigitalOcean. Never private keys."
  type        = list(string)
  validation {
    condition     = length(var.ssh_key_fingerprints) > 0
    error_message = "Supply at least one registered SSH public key fingerprint."
  }
}

variable "admin_cidrs" {
  description = "Operator's public IPv4 CIDRs allowed to SSH, normally one address with /32."
  type        = list(string)
  validation {
    condition = length(var.admin_cidrs) > 0 && alltrue([
      for cidr in var.admin_cidrs : can(cidrnetmask(cidr)) && !endswith(cidr, "/0")
    ])
    error_message = "Supply valid restricted IPv4 CIDRs; unrestricted /0 SSH access is rejected."
  }
}

variable "enable_droplet_backups" {
  description = "Optional billed provider backups; not a substitute for PostgreSQL dumps stored off-server."
  type        = bool
  default     = false
}
