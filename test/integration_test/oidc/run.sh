#!/usr/bin/env bash
# Copyright 2025 Chaos Mesh Authors.
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
# http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
# End-to-end integration test for OIDC authentication of the Chaos Dashboard.
#
# It provisions a real Keycloak as the OIDC provider, configures the minikube
# kube-apiserver to trust it, installs Chaos Mesh with oidcSecurityMode enabled,
# then drives the full authorization-code login flow through the dashboard and
# checks that dashboard sessions use the OIDC identity for Kubernetes RBAC.
#
# Prerequisites (provided by the CI workflow, or set up manually for local runs):
#   - a running minikube cluster using the docker driver
#   - chaos-mesh / chaos-daemon / chaos-dashboard images loaded into the node,
#     where the dashboard image contains the OIDC code under test
#   - kubectl / helm / yq / openssl / curl / python3 on PATH

set -eu

cur=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
cd "$cur"
repo_root=$(cd "$cur/../../.." && pwd)

# ---- configuration (override via environment) ----------------------------
NS_CHAOS=${NS_CHAOS:-chaos-mesh}
NS_KEYCLOAK=${NS_KEYCLOAK:-keycloak}
REALM=${REALM:-kubernetes-oidc}
CLIENT_ID=${CLIENT_ID:-chaos-dashboard}
USERNAME=${USERNAME:-test-user}
PASSWORD=${PASSWORD:-password}
# global tag for chaos-mesh / chaos-daemon, dashboard tag may differ locally
IMAGE_TAG=${IMAGE_TAG:-latest}
DASHBOARD_IMAGE_TAG=${DASHBOARD_IMAGE_TAG:-$IMAGE_TAG}
DASHBOARD_URL=${DASHBOARD_URL:-http://localhost:2333}

MIP=$(minikube ip)
export KC_HOST="keycloak.${MIP}.nip.io"
ISSUER="https://${KC_HOST}/realms/${REALM}"

WORKDIR=$(mktemp -d)
CA_FILE="${WORKDIR}/tls.crt"
KEY_FILE="${WORKDIR}/tls.key"
SECRET_FILE="${WORKDIR}/client-secret.txt"
SUBJECT_FILE="${WORKDIR}/subject.txt"
DASH_COOKIE="${WORKDIR}/dashboard.cookies"

PF_PID=""
cleanup() {
  if [ -n "${PF_PID}" ]; then
    kill "${PF_PID}" 2>/dev/null || true
    wait "${PF_PID}" 2>/dev/null || true
  fi
  rm -rf "${WORKDIR}"
}
trap cleanup EXIT

# ---- assertion helpers ---------------------------------------------------
fail() { echo "FAIL: $*" >&2; exit 1; }

assert_eq() {
  # assert_eq <expected> <actual> <message>
  [ "$1" = "$2" ] || fail "$3 (expected '$1', got '$2')"
  echo "  OK: $3"
}

assert_contains() {
  # assert_contains <needle> <file> <message>
  grep -q -- "$1" "$2" || fail "$3 (did not find '$1' in $(cat "$2"))"
  echo "  OK: $3"
}

# ---- step 1: self-signed certificate for Keycloak ------------------------
echo "=== [1/7] generating self-signed certificate for ${KC_HOST} ==="
openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout "${KEY_FILE}" -out "${CA_FILE}" -days 365 \
  -subj "/CN=${KC_HOST}" -addext "subjectAltName=DNS:${KC_HOST}" 2>/dev/null

# ---- step 2: ingress + Keycloak deployment -------------------------------
echo "=== [2/7] deploying Keycloak ==="
minikube addons enable ingress >/dev/null
kubectl wait -n ingress-nginx --for=condition=ready pod \
  -l app.kubernetes.io/component=controller --timeout=180s >/dev/null

kubectl create namespace "${NS_KEYCLOAK}" --dry-run=client -o yaml | kubectl apply -f - >/dev/null
kubectl create secret tls keycloak-tls -n "${NS_KEYCLOAK}" \
  --cert="${CA_FILE}" --key="${KEY_FILE}" \
  --dry-run=client -o yaml | kubectl apply -f - >/dev/null
envsubst '${KC_HOST}' < manifests/keycloak.yaml > "${WORKDIR}/keycloak.yaml"
kubectl apply -f "${WORKDIR}/keycloak.yaml" >/dev/null
envsubst '${KC_HOST}' < manifests/keycloak-ingress.yaml > "${WORKDIR}/keycloak-ingress.yaml"

# The admission Service can lag behind the controller Pod's Ready condition.
for attempt in {1..10}; do
  if apply_output=$(kubectl apply -f "${WORKDIR}/keycloak-ingress.yaml" 2>&1); then
    break
  fi
  if [[ "${apply_output}" != *'failed calling webhook "validate.nginx.ingress.kubernetes.io"'* ||
        "${apply_output}" != *'connect: connection refused'* ]] || (( attempt == 10 )); then
    printf '%s\n' "${apply_output}" >&2
    exit 1
  fi
  sleep 2
done
kubectl wait -n "${NS_KEYCLOAK}" --for=condition=available --timeout=240s deployment/keycloak

echo "    waiting for Keycloak discovery endpoint via ingress"
for i in $(seq 1 40); do
  if curl -sf --cacert "${CA_FILE}" "https://${KC_HOST}/realms/master" >/dev/null 2>&1; then break; fi
  sleep 3
  [ "$i" = 40 ] && fail "Keycloak discovery endpoint not reachable"
done

# ---- step 3: configure realm / client / user -----------------------------
echo "=== [3/7] configuring Keycloak realm/client/user ==="
REALM="${REALM}" CLIENT_ID="${CLIENT_ID}" USERNAME="${USERNAME}" PASSWORD="${PASSWORD}" \
  REDIRECT_URIS="${DASHBOARD_URL}/api/auth/oidc/callback" \
  OUTPUT_SECRET_FILE="${SECRET_FILE}" OUTPUT_SUBJECT_FILE="${SUBJECT_FILE}" bash setup-keycloak.sh
CLIENT_SECRET=$(cat "${SECRET_FILE}")

# ---- step 4: patch kube-apiserver to trust Keycloak ----------------------
echo "=== [4/7] patching kube-apiserver for OIDC ==="
KC_HOST="${KC_HOST}" REALM="${REALM}" CLIENT_ID="${CLIENT_ID}" CA_FILE="${CA_FILE}" \
  bash patch-apiserver.sh

# ---- step 5: install Chaos Mesh with oidcSecurityMode --------------------
echo "=== [5/7] installing Chaos Mesh with oidcSecurityMode ==="
helm upgrade --install chaos-mesh "${repo_root}/helm/chaos-mesh" \
  -n "${NS_CHAOS}" --create-namespace --wait --timeout 5m \
  --set images.tag="${IMAGE_TAG}" \
  --set controllerManager.chaosdSecurityMode=false \
  --set controllerManager.leaderElection.enabled=false \
  --set dashboard.image.tag="${DASHBOARD_IMAGE_TAG}" \
  --set-string dashboard.rootUrl="${DASHBOARD_URL}" \
  --set dashboard.oidcSecurityMode.enabled=true \
  --set dashboard.oidcSecurityMode.clientId="${CLIENT_ID}" \
  --set dashboard.oidcSecurityMode.clientSecret="${CLIENT_SECRET}" \
  --set dashboard.oidcSecurityMode.issuerUrl="${ISSUER}" \
  --set-file dashboard.oidcSecurityMode.caBundlePEM="${CA_FILE}" "$@"

kubectl rollout status -n "${NS_CHAOS}" --timeout=180s deployment/chaos-dashboard

kubectl -n "${NS_CHAOS}" port-forward svc/chaos-dashboard 2333:2333 >"${WORKDIR}/port-forward.log" 2>&1 &
PF_PID=$!
# A successful redirect confirms Dashboard can discover Keycloak.
echo "    waiting for dashboard OIDC redirect to be ready"
for i in $(seq 1 30); do
  rc=$(curl -s --max-time 5 -o /dev/null -w '%{http_code}' "${DASHBOARD_URL}/api/auth/oidc/redirect" || true)
  if ! kill -0 "${PF_PID}" 2>/dev/null; then
    cat "${WORKDIR}/port-forward.log" >&2
    fail "dashboard port-forward exited before OIDC redirect was ready"
  fi
  [ "${rc}" = "302" ] && break
  sleep 2
  [ "$i" = 30 ] && fail "dashboard OIDC redirect not ready (last http=${rc})"
done

# ---- step 6: drive the OIDC authorization-code login flow ----------------
oidc_login() {
  local kc_cookie auth_url form_action callback response_code
  kc_cookie="${WORKDIR}/keycloak.cookies"

  # dashboard /redirect -> Keycloak authorize URL
  auth_url=$(curl -s -c "${DASH_COOKIE}" -o /dev/null -D - "${DASHBOARD_URL}/api/auth/oidc/redirect" \
    | grep -i '^location:' | sed 's/location: //I' | tr -d '\r')
  [ -n "${auth_url}" ] || { echo "ERR: no redirect from dashboard" >&2; return 1; }

  # Keycloak login page -> parse the login form action
  form_action=$(curl -sf --cacert "${CA_FILE}" -c "${kc_cookie}" "${auth_url}" \
    | grep -oE 'action="[^"]*"' | head -1 | sed 's/action="//;s/"$//;s/&amp;/\&/g')
  [ -n "${form_action}" ] || { echo "ERR: failed to parse Keycloak login form" >&2; return 1; }

  # submit credentials -> Keycloak redirects back to dashboard /callback with code
  callback=$(curl -s --cacert "${CA_FILE}" -b "${kc_cookie}" -c "${kc_cookie}" -o /dev/null -D - \
    --data-urlencode "username=${USERNAME}" --data-urlencode "password=${PASSWORD}" \
    "${form_action}" | grep -i '^location:' | sed 's/location: //I' | tr -d '\r')
  case "${callback}" in
    *"/api/auth/oidc/callback?"*code=*) : ;;
    *) fail "no auth code in Keycloak redirect" ;;
  esac

  response_code=$(curl -s -b "${DASH_COOKIE}" -c "${DASH_COOKIE}" -o /dev/null -w '%{http_code}' "${callback}")
  assert_eq "302" "${response_code}" "OIDC callback created a dashboard session"
}

echo "=== [6/7] performing OIDC login through the dashboard ==="
oidc_login

oidc_request() {
  curl -sS -b "${DASH_COOKIE}" -H 'X-Authorization-Method: oidc' "$@"
}

session_status() {
  oidc_request -f "${DASHBOARD_URL}/api/auth/oidc/session" \
    | python3 -c 'import json, sys; print(json.load(sys.stdin)["authenticated"])'
}

assert_eq "True" "$(session_status)" "dashboard reports an authenticated OIDC session"

# the k8s identity is "<issuer>#<sub>" (default oidc-username-claim=sub)
USER_IDENTITY="${ISSUER}#$(cat "${SUBJECT_FILE}")"

# ---- step 7: assert Kubernetes RBAC honors the OIDC identity -------------
echo "=== [7/7] verifying RBAC against the OIDC identity ==="

echo "  - without a binding, the dashboard API must reject the request"
kubectl -n "${NS_CHAOS}" delete rolebinding oidc-test-reader --ignore-not-found >/dev/null
sleep 1
code=$(oidc_request -o "${WORKDIR}/denied.out" -w '%{http_code}' \
  "${DASHBOARD_URL}/api/experiments?kind=PodChaos&namespace=${NS_CHAOS}")
assert_eq "401" "${code}" "unprivileged OIDC user is rejected"
assert_contains "no_namespace_privilege" "${WORKDIR}/denied.out" "rejection cites missing privilege"

echo "  - after granting read access, the same session is limited to the allowed namespace"
kubectl -n "${NS_CHAOS}" create role oidc-test-reader --verb=get,list --resource=podchaos.chaos-mesh.org \
  --dry-run=client -o yaml | kubectl apply -f - >/dev/null
kubectl -n "${NS_CHAOS}" create rolebinding oidc-test-reader --role=oidc-test-reader \
  --user="${USER_IDENTITY}" >/dev/null
sleep 1
code=$(oidc_request -o /dev/null -w '%{http_code}' \
  "${DASHBOARD_URL}/api/experiments?kind=PodChaos&namespace=${NS_CHAOS}")
assert_eq "200" "${code}" "OIDC user can list experiments in the allowed namespace"
code=$(oidc_request -o "${WORKDIR}/denied.out" -w '%{http_code}' \
  "${DASHBOARD_URL}/api/experiments?kind=PodChaos&namespace=${NS_KEYCLOAK}")
assert_eq "401" "${code}" "OIDC user cannot list experiments in another namespace"
assert_contains "no_namespace_privilege" "${WORKDIR}/denied.out" "rejection cites missing privilege"

code=$(oidc_request -X POST -o /dev/null -w '%{http_code}' "${DASHBOARD_URL}/api/auth/oidc/logout")
assert_eq "204" "${code}" "OIDC logout succeeds"
assert_eq "False" "$(session_status)" "server invalidates the prior session on logout"

kubectl -n "${NS_CHAOS}" delete rolebinding,role oidc-test-reader >/dev/null

echo "pass the oidc integration test!"
