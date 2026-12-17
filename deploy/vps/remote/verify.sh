#!/usr/bin/env bash
# Runs on the server. Read-only data checks; exits non-zero if any check fails.
cd "$REMOTE_DIR"
dc() { docker compose -f deploy/vps/docker-compose.yml --env-file .env "$@"; }
psql_in() { dc exec -T postgres sh -c 'psql -At -F"|" -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' "$@"; }
fail=0
for f in db/verify.sql deploy/vps/verify-data.sql; do
  out=$(psql_in < "$f") || { echo "FAIL: could not run $f"; exit 1; }
  echo "$out" | awk -F'|' '{printf "%s  %s (%s)\n", ($2=="t" ? "PASS" : "FAIL"), $1, $3}'
  if echo "$out" | grep -q '|f|'; then fail=1; fi
done
echo
echo "records per disease (publications | studies | links waiting for review):"
psql_in <<'SQL' | awk -F'|' '{printf "  %-26s %5s %5s %5s\n", $1, $2, $3, $4}'
select d.slug,
  (select count(*) from resqyn.disease_publication_link l where l.disease_id = d.id),
  (select count(*) from resqyn.disease_study_link l where l.disease_id = d.id),
  (select count(*) from (
     select l.id from resqyn.disease_publication_link l join resqyn.lookup_link_review_status s on s.id = l.review_status_id and s.code <> 'approved' where l.disease_id = d.id
     union all
     select l.id from resqyn.disease_study_link l join resqyn.lookup_link_review_status s on s.id = l.review_status_id and s.code <> 'approved' where l.disease_id = d.id) x)
from resqyn.disease d where d.in_pilot order by d.slug;
SQL
[ "$fail" = 0 ] && echo "ALL CHECKS PASSED" || echo "SOME CHECKS FAILED"
exit $fail
