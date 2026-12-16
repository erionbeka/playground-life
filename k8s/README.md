# Playground Life: Docker and Kubernetes

Playground Life is a React/Vite + Express/TypeScript application backed by PostgreSQL. It is **not** the Express/SQLite storefront architecture described in the earlier generic hardening checklist.

## Docker

### Build images

The API and web images are separate targets and are built from the repository's lockfile:

```sh
docker build -f Dockerfile.api --target api -t playground-life-api:local .
docker build -f Dockerfile.web --target web -t playground-life-web:local .
```

Both Dockerfiles copy `vendor/` before `npm ci`; this repository uses a local package override and omitting that directory makes a clean container build fail. The web image serves the Vite build from `/var/www/html`, matching the container nginx configuration. The API runs as the unprivileged Node user; nginx listens on unprivileged port 8080 as UID 101.

### Production Compose

1. Copy `.env.example` to `.env`.
2. Generate URL-safe secrets. The hex output is safe to place in the PostgreSQL connection URL:

   ```sh
   openssl rand -hex 32
   ```

3. Set at least `POSTGRES_PASSWORD`, `JWT_SECRET` (32+ random characters), `CORS_ORIGIN` (the exact public HTTPS origin), and `APP_URL` (the public HTTPS URL). Set a separate `MFA_ENCRYPTION_KEY`; configure SMTP credentials if email delivery is required.
4. Start the stack:

   ```sh
   docker compose -f docker-compose.prod.yml up -d --build
   docker compose -f docker-compose.prod.yml ps
   docker compose -f docker-compose.prod.yml logs -f api
   ```

On the first deployment only, seed the initial clinic and administrator. The seed script requires a password of at least 12 characters and re-running it resets that administrator's password:

```sh
read -r -p "Initial admin email: " SEED_ADMIN_EMAIL
read -r -s -p "Initial admin password (12+ characters): " SEED_ADMIN_PASSWORD
printf '\n'
docker compose -f docker-compose.prod.yml exec \
  -e SEED_ADMIN_EMAIL="$SEED_ADMIN_EMAIL" \
  -e SEED_ADMIN_PASSWORD="$SEED_ADMIN_PASSWORD" api npm run db:seed
unset SEED_ADMIN_EMAIL SEED_ADMIN_PASSWORD
```

The bootstrap password is passed only to this one-off command; do not add it to the committed example environment or leave it in a persistent container environment.

The stack exposes only the web container (default host port 8080). The web/API, data, and API-egress networks are separated: web cannot connect directly to PostgreSQL, and PostgreSQL/backup have no outbound network. Put the web port behind an HTTPS reverse proxy or Cloudflare Tunnel; do not expose the API or PostgreSQL ports directly. Set `METRICS_TOKEN` to a random secret to enable `/api/metrics`; leave it empty to keep that endpoint disabled. The API applies migrations on startup and now fails closed in production if PostgreSQL or migrations are unavailable.

The web image has a read-only root filesystem and runs as UID 101. The API runs as the Node user with a read-only root filesystem. The backup sidecar creates a PostgreSQL custom-format dump immediately on start and then daily, retaining 30 days in `./backups`. Backups on the same host are not disaster recovery: copy them off-host and periodically restore them into an isolated database.

Useful checks:

```sh
curl -fsS http://127.0.0.1:8080/health
curl -fsS http://127.0.0.1:8080/api/health
docker compose -f docker-compose.prod.yml exec postgres pg_isready -U playground -d playground_life
```

## Kubernetes (K3s-friendly)

The manifests in `k8s/base` deploy:

- Two stateless API replicas and two static web replicas.
- PostgreSQL 18 as a single-replica StatefulSet with a persistent volume.
- ClusterIP services; only the web service is exposed through the Ingress.
- TLS termination at ingress-nginx, separate per-client auth/MFA and general API limits, health probes, resource requests/limits, restricted container security contexts, API HPA and a PodDisruptionBudget.
- A daily PostgreSQL backup CronJob with 30-day local retention.

### Important production decisions

- The included PostgreSQL StatefulSet is a small-cluster / pilot starting point, **not HA**. For production clinical data, prefer a managed or separately operated PostgreSQL service with tested point-in-time recovery and off-cluster backups.
- The API uses PostgreSQL-backed session-version revocation and is otherwise stateless, so multiple API replicas are supported. The HPA requires Kubernetes Metrics Server.
- The manifests use a placeholder hostname and image tags. Replace the example hostname in `k8s/base/configmap.yaml` and `k8s/base/ingress.yaml`, provision a TLS secret named `playground-life-tls`, and pin the API/web images to the same commit SHA.
- If GHCR packages are private, create an imagePullSecret and add it to both Deployments. Alternatively, explicitly make the published packages public.
- Set `TRUST_PROXY` to the number of trusted proxy hops in front of Express. The default manifest assumes ingress-nginx plus the in-cluster nginx web proxy (2 hops). Add another hop if a trusted external load balancer sits in front.
- PersistentVolumeClaims require a working StorageClass. K3s normally supplies `local-path`; local-path volumes are tied to their node and are not a substitute for replicated storage.

### Create a small K3s cluster

For a single Proxmox VM or dedicated Ubuntu VM, install K3s with the included installer (it disables Traefik because this stack uses ingress-nginx):

```sh
sudo bash k8s/install-k3s.sh
sudo k3s kubectl get nodes -o wide
sudo k3s kubectl get storageclass
sudo k3s kubectl get pods -A
```

The installer uses the official K3s installer, enables Kubernetes Secret encryption at rest, and requires outbound internet access. Secure `/etc/rancher/k3s/k3s.yaml`; do not copy it to an untrusted workstation. Install ingress-nginx using its official installation guide. K3s normally bundles Metrics Server; verify it with `sudo k3s kubectl get apiservice v1beta1.metrics.k8s.io` and install it separately only if that API is unavailable. Configure DNS for the public hostname to point to the ingress endpoint. Do not expose the Kubernetes API server publicly.

### Create namespace and secrets

First create the namespace:

```sh
sudo k3s kubectl apply -f k8s/base/namespace.yaml
```

Generate secrets locally; do not commit the resulting values or a populated Secret manifest:

```sh
DB_PASSWORD="$(openssl rand -hex 32)"
JWT_SECRET="$(openssl rand -hex 32)"
MFA_KEY="$(openssl rand -hex 32)"
METRICS_TOKEN="$(openssl rand -hex 32)"
sudo k3s kubectl -n playground-life create secret generic playground-runtime \
  --from-literal=POSTGRES_PASSWORD="$DB_PASSWORD" \
  --from-literal=DATABASE_URL="postgres://playground:$DB_PASSWORD@postgres:5432/playground_life" \
  --from-literal=JWT_SECRET="$JWT_SECRET" \
  --from-literal=MFA_ENCRYPTION_KEY="$MFA_KEY" \
  --from-literal=METRICS_TOKEN="$METRICS_TOKEN"
unset DB_PASSWORD JWT_SECRET MFA_KEY METRICS_TOKEN
```

After the API and PostgreSQL are healthy, create the one-time bootstrap Secret and run the isolated seed Job. Replace the image tag in `k8s/bootstrap/seed-job.yaml` with the same published API commit tag used by the Deployment:

```sh
read -r -p "Initial admin email: " SEED_ADMIN_EMAIL
read -r -s -p "Initial admin password (12+ characters): " SEED_ADMIN_PASSWORD
printf '\n'
sudo k3s kubectl -n playground-life create secret generic playground-bootstrap \
  --from-literal=SEED_ADMIN_EMAIL="$SEED_ADMIN_EMAIL" \
  --from-literal=SEED_ADMIN_PASSWORD="$SEED_ADMIN_PASSWORD"
unset SEED_ADMIN_EMAIL SEED_ADMIN_PASSWORD
sudo k3s kubectl apply -k k8s/bootstrap
sudo k3s kubectl -n playground-life wait --for=condition=complete job/playground-bootstrap-seed --timeout=5m
sudo k3s kubectl -n playground-life logs job/playground-bootstrap-seed
sudo k3s kubectl -n playground-life delete job playground-bootstrap-seed
sudo k3s kubectl -n playground-life delete secret playground-bootstrap
```

Delete the bootstrap Secret immediately after the seed completes. Do not rerun the seed job casually: it resets the bootstrap administrator password.

Add SMTP_USER and SMTP_PASS to this Secret if email delivery is enabled. The Kubernetes API will not deliver invitation/reset emails without working SMTP configuration.

Create the TLS secret after obtaining a certificate:

```sh
sudo k3s kubectl -n playground-life create secret tls playground-life-tls \
  --cert=fullchain.pem --key=privkey.pem
```

### Deploy immutable images

The `Container Images` GitHub Actions workflow builds both images on pull requests and publishes immutable commit-SHA tags to GHCR when changes reach `main`.

After the workflow publishes a commit, replace `replace-with-commit-sha` in the API, web and seed-job image references with that commit SHA (the image repository names end in `-api` and `-web`), then deploy:

```sh
sudo bash k8s/deploy.sh
sudo k3s kubectl -n playground-life get pods,svc,ingress,pvc
```

Check database readiness and the public health endpoint before inviting clinic users:

```sh
sudo k3s kubectl -n playground-life get pods
sudo k3s kubectl -n playground-life logs deployment/api --tail=100
sudo k3s kubectl -n playground-life get cronjob,jobs
```

### Restore drill

A successful dump is not proof of recoverability. Restore a recent `.dump` into an isolated PostgreSQL database with `pg_restore --clean --if-exists --no-owner`, verify migrations and representative records, then run application health and smoke tests. Run this drill at least monthly and after major schema changes. Set operational recovery objectives of RPO under 24 hours and RTO under one hour, then validate those targets with timed restore exercises. Keep a separate encrypted off-host copy; the local 30-day volume alone is not disaster recovery. Never restore over the live database as a test.

## Operational guardrails

- Keep `.env`, Kubernetes Secrets, database dumps, and SMTP credentials out of Git.
- Do not put real child/clinic data into local development or test environments.
- Research export remains disabled by default.
- Before production pilot use, complete the applicable consent, privacy, data-protection, access-control, backup/restore and incident-response reviews.
- Rotate JWT and MFA encryption keys with a planned session invalidation and MFA re-enrollment strategy; do not casually replace them on a live deployment.
