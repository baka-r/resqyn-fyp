-- One line per table, "schema.table|rows". backup.sh and restore-drill.sh compare these.
select format(
  '%s.%s|%s',
  schemaname,
  tablename,
  (xpath(
    '/row/n/text()',
    query_to_xml(format('select count(*) as n from %I.%I', schemaname, tablename), false, true, '')
  ))[1]
)
from pg_tables
where schemaname not in ('pg_catalog', 'information_schema')
order by schemaname, tablename;
