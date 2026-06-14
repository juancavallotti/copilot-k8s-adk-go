# Terraform: recipes on single-node k3s with HTTPS

Provisions one GCE VM running **single-node k3s** and installs this repo's
[Helm chart](../../../helm) onto it, published at `recipes.juancavallotti.com`
over HTTPS. An alternative runtime to the [`compose`](../compose) deployment —
same app, same domain, same one-VM footprint — and the natural "grows into
Kubernetes" step.

Reuses [`../modules/base`](../modules/base) for the shared infra (VM, static IP,
firewall, Cloud DNS, `.env` secret, service account); this root only adds the
k3s-specific startup workload.

## Architecture

```
Cloud DNS  recipes.juancavallotti.com ──> static IP
                                            │
                                   GCE VM (Debian 12) — single-node k3s
                                   ├─ Traefik (k3s built-in)  :80/:443
                                   │    ├─ /agent ─> agent svc (SSE)
                                   │    └─ /      ─> web svc
                                   ├─ cert-manager → Let's Encrypt (recipes-tls)
                                   ├─ recipes Helm release (db/api/agent/web)
                                   └─ .env <- Secret Manager (at boot)
```

- **Images** come from Docker Hub (`juancavallotti/recipes-*`).
- **Chart** comes from Docker Hub OCI (`oci://registry-1.docker.io/juancavallotti/recipes`).
- **No app/chart source on the VM.** Only the `.env` is fetched (Secret Manager),
  and the chart values are rendered from it on the box, so API keys never touch
  instance metadata.
- **Ingress** is k3s's built-in **Traefik** (the chart's nginx-only annotations
  are harmless no-ops; Traefik streams SSE and allows large bodies by default).
- **TLS** is **Let's Encrypt production** via cert-manager (HTTP-01 through Traefik).

## Prerequisites

```sh
# 1. Auth
gcloud auth application-default login

# 2. Publish images (amd64) and the chart to Docker Hub
docker login
task push:images:amd64
helm registry login registry-1.docker.io
task helm:push                 # publishes recipes-<version> to Docker Hub OCI

# 3. A real repo-root .env (cp .env.example .env; set GEMINI_API_KEY) — its full
#    contents become the Secret Manager secret.
```

The Docker Hub image repos **and the chart OCI repo must be public** (the VM pulls
anonymously). `chart_version` must match the version `task helm:push` published
(`helm/Chart.yaml`).

## Usage

```sh
cd deploy/terraform/k3s
cp terraform.tfvars.example terraform.tfvars   # set project_id, dns_managed_zone
terraform init
terraform plan
terraform apply
terraform output           # static_ip, url, ssh_command
```

## Inspecting / operating

SSH in (`terraform output ssh_command`), then:

```sh
export KUBECONFIG=/etc/rancher/k3s/k3s.yaml
kubectl get pods -A                              # cert-manager, traefik, recipes/*
kubectl -n recipes get ingress,certificate       # recipes-tls -> Ready
helm -n recipes status recipes
# first-boot provisioning log:
sudo journalctl -u google-startup-scripts --no-pager | tail -50
```

## Notes & caveats

- **Cert timing:** Let's Encrypt issues only after the A record resolves and
  Traefik serves :80 for the HTTP-01 challenge. A few minutes after `apply` the
  cert may be pending; cert-manager retries. Watch
  `kubectl -n recipes describe certificate recipes-tls`.
- **Memory:** `e2-medium` (4 GB) with k3s + cert-manager + Traefik + 5 app pods
  (agent requests 512Mi) is tight; fine for a lab with no load. Bump
  `machine_type` to `e2-standard-2` on memory pressure.
- **Updating:** the startup script self-guards with `/opt/recipes/.provisioned`
  and won't re-run on reboot (k3s's systemd service keeps the cluster up). To roll
  out new images/chart, on the VM re-run `helm upgrade --install recipes ...`
  (values at `/opt/recipes/values.yaml`), or `sudo rm /opt/recipes/.provisioned`
  and reboot to re-provision.
- **One deployment at a time:** `compose/` and `k3s/` share the `domain` (one A
  record). `instance_name` differs (`recipes-k3s`) so GCP resources don't clash,
  but don't point both at the same domain at once.
- **Persistence:** Postgres uses k3s's `local-path` storage on the boot disk —
  destroyed with the VM.
- **Cost:** ~same as compose (~$30/mo: VM + boot disk + external IPv4). No LB.
- **Teardown:** `terraform destroy`.
