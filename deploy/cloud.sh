#!/bin/bash
# Run inside kb-gcloud-cli. Never print the Workers credentials.
set -euo pipefail
project=${1:?project}
revision=${2:?commit}
mode=${3:?create or upload}
[[ $project =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ && $revision =~ ^[a-f0-9]{40}$ ]]
[[ $mode == create || $mode == upload ]]
[[ -s /release.tar.gz ]]
IFS= read -r account
IFS= read -r token
[[ $account =~ ^[a-fA-F0-9]{32}$ && $token =~ ^[A-Za-z0-9_.-]{20,}$ ]] || { echo 'Check Workers credentials'; exit 1; }
export CLOUDSDK_CORE_PROJECT="$project" CLOUDSDK_COMPUTE_ZONE=asia-south1-a CLOUDSDK_COMPUTE_REGION=asia-south1
gcloud projects describe "$project" --format='value(projectId)'
if [[ $mode == create ]]; then
  gcloud services enable compute.googleapis.com iap.googleapis.com
  gcloud compute networks create kb-live --subnet-mode=custom
  gcloud compute networks subnets create kb-india --network=kb-live --range=10.42.0.0/24
  gcloud compute firewall-rules create kb-web --network=kb-live --target-tags=kb-live --allow=tcp:80,tcp:443 --source-ranges=0.0.0.0/0
  gcloud compute firewall-rules create kb-iap --network=kb-live --target-tags=kb-live --allow=tcp:22 --source-ranges=35.235.240.0/20
  gcloud compute addresses create kb-ip
  gcloud compute instances create kb-live --subnet=kb-india --tags=kb-live --address=kb-ip \
    --machine-type=e2-medium --image-project=ubuntu-os-cloud --image-family=ubuntu-2404-lts-amd64 \
    --boot-disk-size=30GB --boot-disk-type=pd-balanced --no-service-account --no-scopes
fi
ip=$(gcloud compute addresses describe kb-ip --format='value(address)')
actual=$(gcloud compute instances describe kb-live --format='value(networkInterfaces[0].accessConfigs[0].natIP)')
[[ $ip == "$actual" && $ip =~ ^[0-9.]+$ ]]
host="krikbuzz-${ip//./-}.sslip.io"
getent ahostsv4 "$host" | grep -F "$ip " >/dev/null
remote() { gcloud compute ssh kb-live --quiet --tunnel-through-iap --command="$1" -- -T; }
for attempt in {1..12}; do
  if remote 'true' </dev/null; then break; fi
  sleep 5
done
gcloud compute scp --quiet --tunnel-through-iap /release.tar.gz kb-live:kb-release.tar.gz
sha=$(sha256sum /release.tar.gz | cut -d' ' -f1)
remote "echo '$sha  kb-release.tar.gz' | sha256sum -c - && tar -xzf kb-release.tar.gz deploy/install.sh"
printf '%s\n%s\n' "$account" "$token" | remote "sudo -n bash deploy/install.sh $host \"\$HOME/kb-release.tar.gz\" $revision"
echo "https://$host"
