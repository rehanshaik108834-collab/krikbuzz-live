#!/bin/bash
# Run as root on the demo host. No API credentials, archives or rows leave this host.
set -euo pipefail
umask 077
base=/opt/krikbuzz/backups
install -d -m 700 "$base"
exec 9>"$base/.lock"
flock -n 9 || exit 1
cd "$base"
db=krikbuzz-db-1
sql(){ docker exec "$db" psql -XAtq -v ON_ERROR_STOP=1 -U postgres -d postgres -c "$1"; }
size=$(sql "select pg_database_size(current_database())")
free=$(df -PB1 . | awk 'NR==2 {print $4}')
(( free > size*3+2147483648 )) || { echo "Insufficient restore space"; exit 1; }
work=$(mktemp -d "$base/.pending-XXXXXXXX")
sandbox=''
cleanup(){
  if [[ -n $sandbox ]]; then docker rm -fv "$sandbox" >/dev/null; fi
  rm -f -- "$work/demo.dump" "$work/SHA256SUMS"
  if [[ -d $work ]]; then rmdir "$work"; fi
}
trap cleanup EXIT
before=$(sql 'select max(seq) from demo_balls')
docker exec "$db" pg_dump -U postgres -d postgres -Fc -Z 2 --lock-wait-timeout=5s > "$work/demo.dump"
after=$(sql 'select max(seq) from demo_balls')
(cd "$work"; sha256sum demo.dump > SHA256SUMS; sha256sum -c SHA256SUMS)
# Only the disposable container has trust authentication and no network or TCP listener.
image=$(docker inspect --format '{{.Image}}' "$db")
sandbox=$(docker run --pull=never --network none --log-driver none -d --memory 384m --cpus 0.5 -e POSTGRES_HOST_AUTH_METHOD=trust "$image" -c listen_addresses= -c shared_buffers=32MB)
for i in {1..60}; do
  if docker exec "$sandbox" sh -c 'test "$(cat /proc/1/comm)" = postgres && pg_isready -q -U postgres'; then break; fi
  sleep 1
done
docker exec "$sandbox" createdb -U postgres -T template0 restore_check
docker exec -i "$sandbox" pg_restore -U postgres --exit-on-error --single-transaction -d restore_check < "$work/demo.dump"
check(){ docker exec "$sandbox" psql -XAtq -v ON_ERROR_STOP=1 -U postgres -d restore_check -c "$1"; }
restored=$(check 'select max(seq) from demo_balls')
(( before<=restored && restored<=after ))
valid=$(check "select min(seq)=1 and count(*)=max(seq) and bool_and((ball->>'seq')::bigint is not distinct from seq) from demo_balls")
[[ $valid == t ]]
# Compare the immutable delivery prefix, including every JSON field.
digest="select seq,ball from demo_balls where seq<=$restored order by seq"
original=$(sql "$digest" | sha256sum)
copy=$(check "$digest" | sha256sum)
[[ $original == "$copy" ]]
check "select json_build_object('through',max(seq),'deliveries',count(*),
  'captions',(select count(*) from demo_captions),'picks',(select count(*) from demo_picks),
  'chat',(select count(*) from demo_chat),'users',(select count(*) from users),
  'summaries',(select count(*) from demo_summaries)) from demo_balls"
echo "Verified immutable delivery prefix. Database bytes $size, dump bytes $(stat -c%s "$work/demo.dump")"
docker rm -fv "$sandbox" >/dev/null
sandbox=''
dest="verified-$(date -u +%Y%m%dT%H%M%SZ)"
mv -T "$work" "$dest"
# Prune only managed files and only after publishing a fully verified replacement.
mapfile -t archives < <(find . -maxdepth 1 -type d -name 'verified-????????T??????Z' | sort -r)
for old in "${archives[@]:3}"; do
  [[ $old =~ ^\./verified-[0-9]{8}T[0-9]{6}Z$ ]] || continue
  rm -f -- "$old/demo.dump" "$old/SHA256SUMS"
  rmdir "$old"
done
echo "Backup $dest verified"
