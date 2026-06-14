# Terraform: recipes on a single GCE VM with HTTPS

Provisions one `e2-medium` GCE instance that runs the repo's
[docker-compose](../../../docker-compose.yml) stack, fronted by
[Caddy](../../Caddyfile) which terminates TLS with a free, auto-renewing **Let's
Encrypt** certificate. The site is published at `recipes.juancavallotti.com`
via a Cloud DNS A record.

The shared infrastructure (VM, IP, firewall, DNS, secret, service account) lives
in [`../modules/base`](../modules/base); this root only adds the compose-specific
workload (startup script + config metadata).

No Kubernetes, no load balancer. **No source code on the VM** — it pulls the
published `juancavallotti/recipes-*` images from Docker Hub (build/push them
with `task push:images:amd64`) and gets only the compose + Caddy config, which
Terraform injects via instance metadata. There is no `git clone` and no GitHub
dependency.

## Architecture

```
Cloud DNS  recipes.juancavallotti.com ──> static IP
                                            │
                                   GCE e2-medium VM (Debian 12)
                                   ├─ Caddy  :80/:443  (Let's Encrypt TLS)
                                   │    ├─ /agent* ─> agent:4100  (SSE)
                                   │    └─ /      ─> web:3000
                                   ├─ web / backend / agent / postgres (compose)
                                   ├─ .env  <- Secret Manager (at boot)
                                   └─ compose.yml + Caddyfile <- TF metadata (at boot)
```

## What it creates

- Service account for the VM with `secretAccessor` on one secret only.
- A single Secret Manager secret holding the **entire `.env`** (the repo-root
  `.env` by default; override with `dotenv_path`).
- Static external IP + firewall rules (80/443 open; 22 per `ssh_source_ranges`).
- The `e2-medium` instance, whose startup script installs Docker, fetches the
  `.env` (Secret Manager) and the compose/Caddy config (instance metadata), and
  runs the prod stack via a `systemd` unit (so it survives reboots).
- A Cloud DNS A record `recipes` -> the static IP.

## Prerequisites

- `gcloud auth application-default login` (or a service-account credential).
- The `juancavallotti.com` zone already exists in **Cloud DNS**; you need its
  *zone name* (not the DNS name) for `dns_managed_zone`.
- A real `.env` at the repo root (`cp .env.example .env`, set `GEMINI_API_KEY`).
  Its full contents become the secret.

## Usage

```sh
cd deploy/terraform/compose
cp terraform.tfvars.example terraform.tfvars   # edit project_id, dns_managed_zone
terraform init
terraform plan
terraform apply
terraform output           # static_ip, url, ssh_command
```

## Notes & caveats

- **First cert takes a few minutes.** Caddy can only obtain the Let's Encrypt
  cert once the A record has propagated and ports 80/443 are reachable. Right
  after `apply`, `https://...` may briefly fail; Caddy retries automatically.
  Watch with `sudo docker compose ... logs caddy` on the VM.
- **Secrets land in Terraform state.** Because the `.env` value is set via
  Terraform, it is stored in state — keep state local/private (this dir's
  `.gitignore` excludes `*.tfstate` and `*.tfvars`). For a lab this is fine; to
  avoid it, create the secret value out-of-band with `gcloud` instead.
- **Updating the running app:** rebuild/push images (`task push:images:amd64`),
  then on the VM `sudo systemctl restart recipes` (its `ExecStartPre` pulls
  latest, then `up -d`).
- **Changing config or secrets:** edit the compose/Caddy files or `.env` locally
  and `terraform apply` (updates the metadata / a new secret version). The VM
  picks them up on next boot — `gcloud compute instances reset <name>` — or
  re-run the startup script. (The running `systemd` unit only does
  `compose pull/up`, not a re-fetch.)
- **Persistence:** `postgres-data`, `agent-images`, and `caddy-data` are Docker
  named volumes on the boot disk — destroyed with the VM. Out of scope to put
  them on a separate persistent disk.
- **Cost (rough):** `e2-medium` ~$25/mo + boot disk ~$1-3/mo + external IPv4
  ~$3.65/mo (in-use IPv4 is billed since 2024) ≈ ~$30/mo flat. Secret Manager +
  Cloud DNS negligible. No load balancer. (E2 gets no sustained-use discount;
  a 1-yr committed-use discount cuts the VM ~37%.)
- **Teardown:** `terraform destroy` removes everything (VM, IP, secret, DNS
  record, SA, firewall rules).
