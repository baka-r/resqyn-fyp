#!/usr/bin/env bash
# Runs on the server. Installs (or refreshes) the nightly database backup in root's crontab.
set -e
chmod +x "$REMOTE_DIR/deploy/vps/backup.sh"
mkdir -p "$REMOTE_DIR/backups"
line="30 3 * * * $REMOTE_DIR/deploy/vps/backup.sh >> $REMOTE_DIR/backups/backup.log 2>&1 # resqyn-fyp"
{ crontab -l 2>/dev/null | grep -v '# resqyn-fyp$' || true; echo "$line"; } | crontab -
echo "nightly backup installed (03:30 server time, 7 days kept)"
