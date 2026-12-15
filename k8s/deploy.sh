#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAMESPACE="playground-life"

if ! command -v kubectl >/dev/null 2>&1; then
  echo "kubectl is required (K3s includes it as: sudo k3s kubectl)." >&2
  exit 1
fi

kubectl apply -k "$ROOT/k8s/base"

echo "Waiting for PostgreSQL..."
kubectl -n "$NAMESPACE" rollout status statefulset/postgres --timeout=5m

echo "Waiting for API..."
kubectl -n "$NAMESPACE" rollout status deployment/api --timeout=10m

echo "Waiting for web..."
kubectl -n "$NAMESPACE" rollout status deployment/web --timeout=5m

kubectl -n "$NAMESPACE" get pods,services,ingress
