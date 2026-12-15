#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAMESPACE="playground-life"

if command -v kubectl >/dev/null 2>&1; then
  KUBECTL=(kubectl)
elif command -v k3s >/dev/null 2>&1; then
  KUBECTL=(k3s kubectl)
else
  echo "kubectl or k3s is required." >&2
  exit 1
fi

"${KUBECTL[@]}" apply -k "$ROOT/k8s/base"

echo "Waiting for PostgreSQL..."
"${KUBECTL[@]}" -n "$NAMESPACE" rollout status statefulset/postgres --timeout=5m

echo "Waiting for API..."
"${KUBECTL[@]}" -n "$NAMESPACE" rollout status deployment/api --timeout=10m

echo "Waiting for web..."
"${KUBECTL[@]}" -n "$NAMESPACE" rollout status deployment/web --timeout=5m

"${KUBECTL[@]}" -n "$NAMESPACE" get pods,services,ingress
