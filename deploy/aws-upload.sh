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
if [[ $revision == verify-timer ]]; then
  ssh -T "${opts[@]}" "ubuntu@$ip" 'sudo -n bash -se' <<'CHECK'
systemctl is-active krikbuzz-backup.timer
systemctl show krikbuzz-backup.timer -p NextElapseUSecRealtime
systemctl start krikbuzz-backup.service
systemctl show krikbuzz-backup.service -p Result
cd /opt/krikbuzz/backups
latest=$(find . -maxdepth 1 -type d -name 'verified-*' | sort | tail -1)
test -n "$latest"
cd "$latest"
stat -c '%a %U %s %n' demo.dump
sha256sum -c SHA256SUMS
CHECK
  exit
fi
if [[ $revision == backup ]]; then
  ssh -T "${opts[@]}" "ubuntu@$ip" "sudo -n bash -s" < /deploy/backup.sh
  exit
fi
if [[ $revision == admin-check ]]; then
  ssh -T "${opts[@]}" "ubuntu@$ip" "sudo docker exec -i krikbuzz-web-1 node --input-type=module - https://$host"
  exit
fi
if [[ $revision == hub-status ]]; then
  # Inspect existing backups without triggering rotation or exporting data.
  ssh -T "${opts[@]}" "ubuntu@$ip" 'sudo -n bash -se' <<'STORAGE'
set -o pipefail
systemctl is-active --quiet krikbuzz-backup.timer
cd /opt/krikbuzz/backups
latest=$(find . -maxdepth 1 -type d -name 'verified-????????T??????Z' | sort | tail -1)
test -n "$latest"
cd "$latest"
test "$(stat -c '%a:%U' demo.dump)" = "600:root"
sha256sum --check SHA256SUMS
echo "STORAGE $(df -PB1 . | awk 'NR==2 {print $4}') $(stat -c%s demo.dump) $(($(date +%s)-$(stat -c%Y demo.dump)))"
STORAGE
  # Namespace-local aggregate counters only. Never collect peer addresses.
  ssh -T "${opts[@]}" "ubuntu@$ip" 'sudo docker exec -i krikbuzz-edge-1 sh -s' <<'TCP'
uname -r
echo "Edge thin timeouts: $(cat /proc/sys/net/ipv4/tcp_thin_linear_timeouts)"
echo "Edge minimum RTO us: $(cat /proc/sys/net/ipv4/tcp_rto_min_us)"
awk '/^Tcp(Ext)?:/ {
  if ($2 !~ /^[0-9]+$/) {for(i=2;i<=NF;i++) name[i]=$i}
  else for(i=2;i<=NF;i++) if(name[i] ~ /^(OutSegs|RetransSegs|TCPTimeouts|TCPLossProbes|TCPLossProbeRecovery|TCPFastRetrans|TCPSpuriousRTOs|TCPBacklogDrop|TCPAbortOnTimeout)$/) print name[i], $i
}' /proc/net/snmp /proc/net/netstat
TCP
  ssh -T "${opts[@]}" "ubuntu@$ip" 'free -m; df -h /; sudo docker stats --no-stream --format "{{.Name}} {{.MemUsage}}"; if sudo docker inspect krikbuzz-redis-1 >/dev/null 2>&1; then sudo docker exec krikbuzz-redis-1 redis-cli pubsub numsub demo:events; sudo docker exec krikbuzz-redis-1 redis-cli info commandstats | grep cmdstat_publish; fi'
  ssh -T "${opts[@]}" "ubuntu@$ip" 'sudo docker exec -i krikbuzz-web-1 node --input-type=module -' <<'NODE'
import pg from 'pg'
for(const id of ['a','b']){
  const {writes=[],...status}=await (await fetch('http://hub-'+id+':8080/ready')).json()
  console.log(status)
  console.log('GATEWAY',id,status.seq,status.subscribed)
  console.log(id,'seq/expected/completed/errors/maxMs',writes.map(w=>[w.seq,w.expected,w.completed,w.errors,w.maxMs].join('/')).join(' '))
}
const db=new pg.Client()
await db.connect()
await db.query('begin read only')
const {rows:[storage]}=await db.query('select pg_database_size(current_database()) as bytes,max(seq) as head from demo_balls')
console.log('DATABASE',storage.bytes,storage.head)
console.log((await db.query('select source,count(*) from (select source from demo_captions order by seq desc limit 2048) recent group by source')).rows)
const usageToday={}
for(const table of ['caption_budget','ask_budget','chat_budget','summary_budget']){
  console.log(table,(await db.query('select day,used from '+table+' order by day desc limit 2')).rows)
  const {rows:[row]}=await db.query("select used from "+table+" where day=(now() at time zone 'UTC')::date")
  usageToday[table]=Number(row?.used??0)
}
const {rows:[coverage]}=await db.query("select count(*)::int as total,count(*) filter(where source='local')::int as local from (select source from demo_captions order by seq desc limit 2048) recent")
console.log('AI_USAGE '+JSON.stringify({at:new Date().toISOString(),usageToday,coverage}))
const {rows:[usage]}=await db.query(`
  select used, count(*) as deliveries from caption_budget
  join demo_balls on (to_timestamp((ball->>'generatedAt')::bigint/1000.0) at time zone 'UTC')::date=day
  where day=(now() at time zone 'UTC')::date group by used`)
if(usage)console.log({deliveriesUTC:usage.deliveries,projectedNeuronsAt34560:Math.ceil(usage.used*34560/usage.deliveries)})
await db.end()
NODE
  exit
fi
if [[ $revision == paired ]]; then
  ssh -T "${opts[@]}" "ubuntu@$ip" "sudo docker exec -i krikbuzz-web-1 node --input-type=module-typescript - https://$host 64 --contract --two-hubs --require-compression --trace"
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
