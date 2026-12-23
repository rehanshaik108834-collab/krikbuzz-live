#!/bin/bash
set -euo pipefail
ip=$1
revision=$2
fingerprint=$3
host=krikbuzz-${ip//./-}.sslip.io
ssh-keyscan -T 12 -t ed25519 "$ip" > /tmp/known_hosts
actual=$(ssh-keygen -lf /tmp/known_hosts | awk '{print $2}')
[[ $actual == "$fingerprint" ]] || { echo 'Unexpected SSH host key'; exit 1; }
opts=(-i /keys/demo -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=/tmp/known_hosts)
if [[ $revision == admin-check ]]; then
  ssh -T "${opts[@]}" "ubuntu@$ip" "sudo docker exec -i krikbuzz-web-1 node --input-type=module - https://$host"
  exit
fi
if [[ $revision == hub-status ]]; then
  ssh -T "${opts[@]}" "ubuntu@$ip" 'free -m; df -h /; sudo docker stats --no-stream --format "{{.Name}} {{.MemUsage}}"; if sudo docker inspect krikbuzz-redis-1 >/dev/null 2>&1; then sudo docker exec krikbuzz-redis-1 redis-cli pubsub numsub demo:events; sudo docker exec krikbuzz-redis-1 redis-cli info commandstats | grep cmdstat_publish; fi'
  exit
fi
if [[ $revision == probe ]]; then
  ssh -T "${opts[@]}" "ubuntu@$ip" "sudo docker exec -i krikbuzz-web-1 node --input-type=module-typescript - https://$host 12"
  exit
fi
scp "${opts[@]}" /release.tar.gz "ubuntu@$ip:kb-release.tar.gz" </dev/null
sha=$(sha256sum /release.tar.gz | cut -d' ' -f1)
ssh -T "${opts[@]}" "ubuntu@$ip" "set -e; echo '$sha  kb-release.tar.gz' | sha256sum -c -; tar -xzf kb-release.tar.gz deploy/install.sh; sudo -n bash deploy/install.sh $host /home/ubuntu/kb-release.tar.gz $revision"
echo "https://$host"
