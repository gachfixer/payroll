#!/usr/bin/env bash
# Rebuild and restart after copying new code into /opt/eazy-hr. Run as root: sudo bash deploy/update.sh
set -euo pipefail
cd /opt/eazy-hr
chown -R eazyhr:eazyhr .
sudo -u eazyhr npm ci
sudo -u eazyhr npm run build
systemctl restart eazy-hr
sleep 3
curl -fsS http://127.0.0.1:3000/api/health && echo " <- app is healthy"
