output "static_ip" {
  description = "External static IP of the VM (the A record points here)."
  value       = module.base.static_ip
}

output "url" {
  description = "Public HTTPS URL once DNS resolves and cert-manager issues the cert."
  value       = module.base.url
}

output "ssh_command" {
  description = "Convenience SSH command via gcloud."
  value       = module.base.ssh_command
}

output "secret_id" {
  description = "Secret Manager secret holding the .env."
  value       = module.base.secret_id
}
