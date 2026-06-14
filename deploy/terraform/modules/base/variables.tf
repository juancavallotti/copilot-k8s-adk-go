# Shared infrastructure for a single-VM deployment. Workload-agnostic: the
# caller supplies the VM startup script, any file metadata, and the .env secret
# contents. Used by the docker-compose deployment today and k3s next.

variable "project_id" {
  type        = string
  description = "GCP project ID to deploy into."
}

variable "region" {
  type        = string
  description = "GCP region for the static IP."
  default     = "us-central1"
}

variable "zone" {
  type        = string
  description = "GCP zone for the GCE instance."
  default     = "us-central1-a"
}

variable "machine_type" {
  type        = string
  description = "GCE machine type for the VM."
  default     = "e2-medium"
}

variable "instance_name" {
  type        = string
  description = "Name for the GCE instance and related resources (also the network tag)."
  default     = "recipes"
}

variable "domain" {
  type        = string
  description = "Fully-qualified hostname served on the VM; the A record points here."
}

variable "dns_managed_zone" {
  type        = string
  description = "Name (not DNS name) of the existing Cloud DNS managed zone."
}

variable "ssh_source_ranges" {
  type        = list(string)
  description = "CIDR ranges allowed to reach SSH (port 22)."
  default     = ["0.0.0.0/0"]
}

variable "web_tcp_ports" {
  type        = list(string)
  description = "TCP ports opened to the world for the workload (e.g. k3s may add 6443)."
  default     = ["80", "443"]
}

variable "boot_disk_size_gb" {
  type        = number
  description = "Boot disk size in GB."
  default     = 30
}

variable "secret_id" {
  type        = string
  description = "Secret Manager secret ID to create for the .env."
}

variable "secret_data" {
  type        = string
  description = "Full contents of the .env stored as the secret value."
  sensitive   = true
}

variable "startup_script" {
  type        = string
  description = "Rendered startup script the VM runs on first boot."
}

variable "metadata" {
  type        = map(string)
  description = "Extra instance metadata (e.g. workload config files the startup script fetches)."
  default     = {}
}
