#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run this installer as root: sudo bash k8s/install-k3s.sh" >&2
  exit 1
fi

if command -v k3s >/dev/null 2>&1; then
  echo "K3s is already installed."
  exit 0
fi

if ! command -v curl >/dev/null 2>&1; then
  echo "curl is required. Install it first." >&2
  exit 1
fi

# Single-node K3s pilot. Traefik is disabled because the manifests use ingress-nginx.
curl -sfL https://get.k3s.io | INSTALL_K3S_EXEC="server --disable traefik --secrets-encryption --write-kubeconfig-mode 640" sh -

echo
echo "K3s installed. Use sudo k3s kubectl, or copy /etc/rancher/k3s/k3s.yaml"
echo "to a secured operator workstation and update its server address."
