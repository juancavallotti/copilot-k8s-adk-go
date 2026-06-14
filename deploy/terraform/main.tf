# Single GCE e2-medium VM running the recipes docker-compose stack, fronted by
# Caddy (Let's Encrypt TLS) at var.domain. See deploy/terraform/README.md.

# ---- Required APIs ---------------------------------------------------------
resource "google_project_service" "apis" {
  for_each = toset([
    "compute.googleapis.com",
    "dns.googleapis.com",
    "secretmanager.googleapis.com",
  ])
  service            = each.value
  disable_on_destroy = false
}

# ---- Service account for the VM --------------------------------------------
resource "google_service_account" "vm" {
  account_id   = "${var.instance_name}-vm"
  display_name = "Recipes VM (${var.instance_name})"
}

# ---- Secret: the whole .env stored as one unit -----------------------------
resource "google_secret_manager_secret" "env" {
  secret_id = "${var.instance_name}-env"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "env" {
  secret      = google_secret_manager_secret.env.id
  secret_data = file(var.dotenv_path)
}

resource "google_secret_manager_secret_iam_member" "vm_access" {
  secret_id = google_secret_manager_secret.env.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.vm.email}"
}

# ---- Networking ------------------------------------------------------------
resource "google_compute_address" "static" {
  name       = "${var.instance_name}-ip"
  region     = var.region
  depends_on = [google_project_service.apis]
}

resource "google_compute_firewall" "web" {
  name    = "${var.instance_name}-allow-web"
  network = "default"

  allow {
    protocol = "tcp"
    ports    = ["80", "443"]
  }

  source_ranges = ["0.0.0.0/0"]
  target_tags   = [var.instance_name]
}

resource "google_compute_firewall" "ssh" {
  name    = "${var.instance_name}-allow-ssh"
  network = "default"

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }

  source_ranges = var.ssh_source_ranges
  target_tags   = [var.instance_name]
}

# ---- The VM ----------------------------------------------------------------
resource "google_compute_instance" "vm" {
  name         = var.instance_name
  machine_type = var.machine_type
  zone         = var.zone
  tags         = [var.instance_name]

  boot_disk {
    initialize_params {
      image = "debian-cloud/debian-12"
      size  = var.boot_disk_size_gb
    }
  }

  network_interface {
    network = "default"
    access_config {
      nat_ip = google_compute_address.static.address
    }
  }

  service_account {
    email  = google_service_account.vm.email
    scopes = ["cloud-platform"]
  }

  # Config files are injected here (read locally at apply time) and fetched from
  # the metadata server by the startup script — so no source code or git clone
  # ever lands on the VM.
  metadata = {
    compose-base = file("${path.module}/../../docker-compose.yml")
    compose-prod = file("${path.module}/../docker-compose.prod.yml")
    caddyfile    = file("${path.module}/../Caddyfile")
  }

  metadata_startup_script = templatefile("${path.module}/startup.sh.tftpl", {
    project_id = var.project_id
    secret_id  = google_secret_manager_secret.env.secret_id
    image_tag  = var.image_tag
    domain     = var.domain
  })

  depends_on = [
    google_secret_manager_secret_version.env,
    google_secret_manager_secret_iam_member.vm_access,
    google_project_service.apis,
  ]
}

# ---- DNS A record ----------------------------------------------------------
data "google_dns_managed_zone" "zone" {
  name = var.dns_managed_zone
}

resource "google_dns_record_set" "a" {
  name         = "${var.domain}."
  type         = "A"
  ttl          = 300
  managed_zone = data.google_dns_managed_zone.zone.name
  rrdatas      = [google_compute_address.static.address]
}
