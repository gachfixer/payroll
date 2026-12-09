#!/usr/bin/env bash
# Nightly PostgreSQL backup for Eazy HR & Payroll. Keeps the last 14 days.
# Install (as root):  cp deploy/backup.sh /usr/local/bin/eazy-hr-backup && chmod 755 /usr/local/bin/eazy-hr-backup
#                     install -d -o postgres -m 700 /var/backups/eazy-hr
#                     echo '30 1 * * * postgres /usr/local/bin/eazy-hr-backup' > /etc/cron.d/eazy-hr-backup
# Restore (into an empty database):  gunzip -c FILE.sql.gz | psql -h localhost -U eazyhr eazy_hr
set -euo pipefail
DB="${1:-eazy_hr}"
DIR=/var/backups/eazy-hr
mkdir -p "$DIR"
pg_dump --no-owner "$DB" | gzip > "$DIR/$DB-$(date +%F).sql.gz"
find "$DIR" -name "$DB-*.sql.gz" -mtime +14 -delete
