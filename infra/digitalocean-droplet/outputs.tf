output "ipv4_address" {
  value = digitalocean_droplet.scheduler.ipv4_address
}

output "ssh_command" {
  value = "ssh root@${digitalocean_droplet.scheduler.ipv4_address}"
}

output "coolcom_dns_record" {
  value = "Create A record: rota.sjhn.ca -> ${digitalocean_droplet.scheduler.ipv4_address} (TTL 300 during setup). Do not add an AAAA record."
}
