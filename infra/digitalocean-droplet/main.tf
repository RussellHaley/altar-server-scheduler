resource "digitalocean_droplet" "scheduler" {
  name       = var.name
  region     = var.region
  size       = var.size
  image      = "ubuntu-24-04-x64"
  ssh_keys   = var.ssh_key_fingerprints
  monitoring = true
  backups    = var.enable_droplet_backups
  ipv6       = false
  user_data  = file("${path.module}/cloud-init.yaml")
  tags       = ["sjhn-scheduler"]

  # This machine holds PostgreSQL data. Replacement/deletion needs a deliberate
  # edit and a verified off-server backup, including when ending the experiment.
  lifecycle {
    prevent_destroy = true
  }
}

resource "digitalocean_firewall" "scheduler" {
  name        = "${var.name}-firewall"
  droplet_ids = [digitalocean_droplet.scheduler.id]

  inbound_rule {
    protocol         = "tcp"
    port_range       = "22"
    source_addresses = var.admin_cidrs
  }

  inbound_rule {
    protocol         = "tcp"
    port_range       = "80"
    source_addresses = ["0.0.0.0/0"]
  }

  inbound_rule {
    protocol         = "tcp"
    port_range       = "443"
    source_addresses = ["0.0.0.0/0"]
  }

  outbound_rule {
    protocol              = "tcp"
    port_range            = "1-65535"
    destination_addresses = ["0.0.0.0/0"]
  }

  outbound_rule {
    protocol              = "udp"
    port_range            = "1-65535"
    destination_addresses = ["0.0.0.0/0"]
  }

  outbound_rule {
    protocol              = "icmp"
    destination_addresses = ["0.0.0.0/0"]
  }
}
