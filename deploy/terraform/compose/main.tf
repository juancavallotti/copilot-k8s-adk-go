# Docker-compose deployment: provisions the shared infra (modules/base) and runs
# the recipes compose stack + Caddy on the VM. No source on the VM — images come
# from Docker Hub and the compose/Caddy config is injected via instance metadata.

locals {
  secret_id = "${var.instance_name}-env"
  # Repo-root .env unless the caller overrides dotenv_path.
  dotenv = var.dotenv_path != "" ? var.dotenv_path : "${path.module}/../../../.env"
}

module "base" {
  source = "../modules/base"

  project_id        = var.project_id
  region            = var.region
  zone              = var.zone
  machine_type      = var.machine_type
  instance_name     = var.instance_name
  domain            = var.domain
  dns_managed_zone  = var.dns_managed_zone
  ssh_source_ranges = var.ssh_source_ranges
  boot_disk_size_gb = var.boot_disk_size_gb

  secret_id   = local.secret_id
  secret_data = file(local.dotenv)

  startup_script = templatefile("${path.module}/startup.sh.tftpl", {
    project_id = var.project_id
    secret_id  = local.secret_id
    image_tag  = var.image_tag
    domain     = var.domain
  })

  # Config files read locally at apply time and fetched from the metadata server
  # by the startup script — so no git clone / source tree on the VM.
  metadata = {
    compose-base = file("${path.module}/../../../docker-compose.yml")
    compose-prod = file("${path.module}/../../docker-compose.prod.yml")
    caddyfile    = file("${path.module}/../../Caddyfile")
  }
}
