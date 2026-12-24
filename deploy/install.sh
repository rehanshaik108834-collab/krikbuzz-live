#!/bin/bash
# Run as root on a dedicated Ubuntu 24.04 VM. Read Workers credentials from stdin.
set -euo pipefail
umask 077
host=${1:?hostname}
archive=${2:?archive}
revision=${3:?commit}
[[ $host =~ ^[a-z0-9.-]+$ && $revision =~ ^[a-f0-9]{40}$ && -f $archive ]]
read -r account
read -r token
[[ $account =~ ^[a-fA-F0-9]{32}$ && $token =~ ^[A-Za-z0-9_.-]{20,}$ ]]
if ! docker compose version >/dev/null 2>&1; then
  apt-get update
  DEBIAN_FRONTEND=noninteractive apt-get install -y docker.io docker-compose-v2
fi
systemctl enable --now docker
mkdir -p /opt/krikbuzz
cd /opt/krikbuzz
if [[ ! -e database.env ]]; then
  password=$(openssl rand -hex 32)
  printf 'POSTGRES_PASSWORD=%s\n' "$password" > database.env
fi
release=$(mktemp -d "$PWD/$revision.XXXXXX")
tar -xzf "$archive" -C "$release"
cat database.env > runtime.tmp
printf 'PUBLIC_HOST=%s\nCLOUDFLARE_ACCOUNT_ID=%s\nCLOUDFLARE_API_TOKEN=%s\n' "$host" "$account" "$token" >> runtime.tmp
printf 'WORKERS_FREE_ASK=yes\nWORKERS_FREE_CHAT=yes\nWORKERS_FREE_COMMENTARY=yes\n' >> runtime.tmp
cd "$release"
compose=(docker compose -p krikbuzz --env-file ../runtime.tmp -f compose.yaml -f compose.release.yaml)
"${compose[@]}" config --quiet
"${compose[@]}" up --build --timeout 3 --wait --wait-timeout 180 -d
mv ../runtime.tmp ../runtime.env
ln -sfn "$release" ../current
curl --retry 15 --retry-all-errors --retry-delay 5 --max-time 10 -fsS "https://$host/api/health"
# The verified archive remains private on the existing VM.
install -m 0644 deploy/krikbuzz-backup.{service,timer} /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now krikbuzz-backup.timer
systemctl show krikbuzz-backup.timer -p NextElapseUSecRealtime
systemctl is-active krikbuzz-backup.timer
