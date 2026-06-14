# Single-node k3s deployment: provisions the shared infra (modules/base) and runs
# the recipes Helm chart on the cluster. No app/chart source on the VM — images
# come from Docker Hub and the chart from Docker Hub OCI; only the .env (Secret
# Manager) is fetched at boot.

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

  # Traefik (k3s built-in) serves 80/443; the kube API on 6443 stays node-local.
  web_tcp_ports = ["80", "443"]

  secret_id   = local.secret_id
  secret_data = file(local.dotenv)

  startup_script = templatefile("${path.module}/startup.sh.tftpl", {
    project_id    = var.project_id
    secret_id     = local.secret_id
    image_tag     = var.image_tag
    domain        = var.domain
    chart_version = var.chart_version
    acme_email    = var.acme_email
  })
}
