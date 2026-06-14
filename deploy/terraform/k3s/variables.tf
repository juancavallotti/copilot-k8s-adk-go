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
  description = "GCE machine type. e2-medium (4GB) is tight with k3s + cert-manager; bump to e2-standard-2 if memory-pressured."
  default     = "e2-medium"
}

variable "instance_name" {
  type        = string
  description = "Name for the GCE instance and related resources. Distinct from the compose deployment to avoid GCP name clashes."
  default     = "recipes-k3s"
}

variable "domain" {
  type        = string
  description = "Fully-qualified hostname the stack is served on (cert-manager gets a Let's Encrypt cert for it)."
  default     = "recipes.juancavallotti.com"
}

variable "dns_managed_zone" {
  type        = string
  description = "Name (not DNS name) of the existing Cloud DNS managed zone."
}

variable "ssh_source_ranges" {
  type        = list(string)
  description = "CIDR ranges allowed to reach SSH (port 22). Restrict to your IP; default is open."
  default     = ["0.0.0.0/0"]
}

variable "image_tag" {
  type        = string
  description = "Tag for the published juancavallotti/recipes-* images to run."
  default     = "latest"
}

variable "chart_version" {
  type        = string
  description = "Version of the recipes chart on Docker Hub OCI (must match what `task helm:push` published; see helm/Chart.yaml)."
  default     = "0.4.0"
}

variable "acme_email" {
  type        = string
  description = "Email for the Let's Encrypt ACME account (expiry notices)."
  default     = "juancavallotti@gmail.com"
}

variable "dotenv_path" {
  type        = string
  description = "Path to the local .env stored as the secret. Empty = repo-root .env (resolved relative to this module)."
  default     = ""
}

variable "boot_disk_size_gb" {
  type        = number
  description = "Boot disk size in GB (holds k3s, images, and local-path Postgres data)."
  default     = 30
}
