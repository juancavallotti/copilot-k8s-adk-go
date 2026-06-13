# Running with Docker Compose

An alternative to the [Helm chart](helm/) for bringing up the full stack
(Postgres + backend API + agent + web) on a single host — no Kubernetes needed.

A single nginx reverse proxy fronts everything, mirroring the chart's ingress:
the web app is served at `/` and the agent at `/agent`, on one origin.

## Quick start

```sh
cp .env.example .env
# edit .env and set GEMINI_API_KEY (other keys optional)

docker compose up --build
```

Then open <http://localhost:8080>.

## What runs

| Service    | Image source            | Role                                              |
|------------|-------------------------|---------------------------------------------------|
| `postgres` | `database/Dockerfile`   | pgvector DB; self-applies `db.sql` on every start |
| `backend`  | `backend/Dockerfile`    | recipes API (`/recipes`, `/search`)               |
| `agent`    | `agent/Dockerfile`      | chat/image agent (bundles `recipes-cli`)          |
| `web`      | `web/Dockerfile`        | React Router frontend (internal only)             |
| `nginx`    | `nginx:alpine`          | reverse proxy; the only published port            |

Startup ordering (replacing the chart's init containers) is handled by
`depends_on` health conditions: backend and agent wait for Postgres to be
healthy; web waits for the backend.

## Configuration

All settings live in `.env` (see `.env.example` for the full list and
defaults, which match `helm/values.yaml`). Common ones:

- `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` — LLM credentials.
- `EMBEDDING_PROVIDER` — `gemini` (default) or `openai`.
- `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` — DB credentials.
- `HTTP_PORT` — host port for the proxy (default `8080`).

## Common commands

```sh
docker compose ps                 # service status / health
docker compose logs -f agent      # follow a service's logs
docker compose down               # stop (data persists in the volume)
docker compose down -v            # stop and wipe the database volume
```

## Using the published images instead of building

The `docker-compose.yml` builds images locally. To pull the published
`juancavallotti/recipes-*` images instead, swap each service's `build:` block
for the commented `image:` line already noted alongside it.
