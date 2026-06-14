variable "project_id" {
  type        = string
  description = "GCP project ID to deploy into."
}

variable "region" {
  type        = string
  description = "GCP region for the static IP and zonal resources."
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
  description = "Name for the GCE instance and related resources."
  default     = "recipes"
}

variable "domain" {
  type        = string
  description = "Fully-qualified hostname the stack is served on (Caddy gets a Let's Encrypt cert for it)."
  default     = "recipes.juancavallotti.com"
}

variable "dns_managed_zone" {
  type        = string
  description = "Name (not DNS name) of the existing Cloud DNS managed zone for juancavallotti.com."
}

variable "ssh_source_ranges" {
  type        = list(string)
  description = "CIDR ranges allowed to reach SSH (port 22). Restrict to your IP; default is open for convenience."
  default     = ["0.0.0.0/0"]
}

variable "image_tag" {
  type        = string
  description = "Tag for the published juancavallotti/recipes-* images to run."
  default     = "latest"
}

variable "dotenv_path" {
  type        = string
  description = "Path to the local .env file whose entire contents are stored as the Secret Manager secret."
  default     = "../../.env"
}

variable "boot_disk_size_gb" {
  type        = number
  description = "Boot disk size in GB (holds images + Docker volumes)."
  default     = 30
}
