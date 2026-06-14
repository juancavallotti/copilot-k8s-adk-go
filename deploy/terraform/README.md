# Terraform

Infrastructure for running the recipes stack on Google Cloud, organized so the
shared base infrastructure is reused by each deployment flavor.

```
deploy/terraform/
├── modules/
│   └── base/      # shared infra: VM, static IP, firewall, Cloud DNS, .env secret, service account
├── compose/       # deployment: base + docker-compose stack + Caddy (Let's Encrypt TLS)
└── k3s/           # deployment: base + single-node k3s + Helm chart + Traefik (Let's Encrypt TLS)
```

- **[`modules/base`](modules/base)** is workload-agnostic. It creates the VM and
  surrounding infra and takes the VM's startup script, any config metadata, and
  the `.env` secret contents as inputs — so different deployments can run
  different software on the same base.
- **[`compose`](compose)** wires `modules/base` to a docker-compose + Caddy
  workload. Run Terraform from there (`cd deploy/terraform/compose`); see its
  [README](compose/README.md).
- **[`k3s`](k3s)** wires `modules/base` to a single-node k3s cluster running the
  [Helm chart](../../helm) behind Traefik with Let's Encrypt TLS. Run Terraform
  from there (`cd deploy/terraform/k3s`); see its [README](k3s/README.md).

Both deployments target the same `domain`, so run one at a time. Additional
flavors can be added as sibling directories that consume `modules/base` the same
way.
