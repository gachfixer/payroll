# Deploying Eazy HR & Payroll to Ubuntu

Tested layout: **Ubuntu 24.04 LTS**, Node.js 24, PostgreSQL 16, Nginx in front, systemd keeping the app running.
App folder `/opt/eazy-hr`, system user `eazyhr`, database `eazy_hr`. Commands run on the server unless noted.

Server size: at least **2 GB RAM** (the build step needs it). On a 1 GB server, add swap first (step 1).

---

## 1. Prepare the server

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx postgresql curl ufw

# Node.js 24 (Ubuntu's own package is too old: scripts need Node 22.18+)
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # v24.x

# App user (no login shell)
sudo useradd --system --create-home --home-dir /var/lib/eazyhr --shell /usr/sbin/nologin eazyhr

# Firewall: SSH + web only. PostgreSQL stays private (localhost).
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable

# Only if the server has 1 GB RAM:
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 2. Create the database

```bash
sudo -u postgres createuser --pwprompt eazyhr      # type the DB password (you'll put it in .env)
sudo -u postgres createdb --owner=eazyhr eazy_hr
```

## 3. Get the code onto the server

**Option A: from GitHub (recommended, makes updates a one-liner)**

```bash
sudo apt install -y git
sudo git clone https://github.com/gachfixer/payroll.git /opt/eazy-hr
```

If the repository is private, GitHub asks for a username and a **personal access token** (not your password):
create one at GitHub → Settings → Developer settings → Fine-grained tokens, with read access to this repo only.

**Option B: release archive.** From Windows (PowerShell): `scp C:\Users\Gacheru\projects\AI\eazy-hr-release.tar.gz YOUR_USER@SERVER_IP:/tmp/`,
then on the server: `sudo mkdir -p /opt/eazy-hr && sudo tar -xzf /tmp/eazy-hr-release.tar.gz -C /opt/eazy-hr`.

Then create the server's own `.env` (it is never in GitHub or the archive):

```bash
sudo cp /opt/eazy-hr/.env.example /opt/eazy-hr/.env
sudo nano /opt/eazy-hr/.env
```

In `.env` set:

| Key | Value |
|---|---|
| `PGHOST` / `PGPORT` | `localhost` / `5432` |
| `PGUSER` / `PGPASSWORD` / `PGDATABASE` | `eazyhr` / the password from step 2 / `eazy_hr` |
| `APP_ENV` | `production` (stops `db:reset` from wiping real data) |
| `COOKIE_SECURE` | `true` once HTTPS is on (see step 7) |
| `ORG_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | your organisation and first admin login (password: 10+ chars, letters and numbers) |
| `SEED_USER_PASSWORD` | delete the line: demo data is not used in production |

Wrap any value containing `#` in double quotes.

```bash
sudo chown -R eazyhr:eazyhr /opt/eazy-hr
sudo chmod 600 /opt/eazy-hr/.env
```

## 4. Install, build, create the database tables

```bash
cd /opt/eazy-hr
sudo -u eazyhr npm ci
sudo -u eazyhr npm run build
sudo -u eazyhr npm run db:setup
```

`db:setup` creates the tables, Kenyan public holidays (2026–2027; add later years under People → Public Holidays), leave types, pay components,
statutory rates and your admin account. **No demo data.** Re-running it is harmless.

## 5. Run it as a service

```bash
sudo cp deploy/eazy-hr.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now eazy-hr
curl http://127.0.0.1:3000/api/health      # {"status":"ok"}
```

## 6. Put Nginx in front

```bash
sudo cp deploy/nginx-eazy-hr.conf /etc/nginx/sites-available/eazy-hr
sudo nano /etc/nginx/sites-available/eazy-hr     # set server_name to your domain
sudo ln -s /etc/nginx/sites-available/eazy-hr /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

## 7. HTTPS (required for login)

Login cookies are HTTPS-only in production. Point your domain's DNS **A record** at the server, then:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d hr.yourdomain.com
```

Open `https://hr.yourdomain.com/login`.

**No domain yet?** To test over `http://SERVER_IP`, set `COOKIE_SECURE=false` in `.env` and
`sudo systemctl restart eazy-hr`. Set it back to `true` once HTTPS works: payroll data must not travel unencrypted.

## 8. First sign-in checklist

1. Sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
2. Remove `ADMIN_PASSWORD` from `.env` (`sudo nano /opt/eazy-hr/.env`), and change your password under **My Account**.
3. **Organisation**: KRA PIN, NSSF employer no., address, branches, departments, positions.
4. **Users**: create the HR and Payroll Officer accounts (the admin cannot see salaries; that is deliberate).
5. HR adds employees; Payroll sets their salary structures.
6. Payroll → **Settings**: confirm PAYE bands, NSSF, SHIF and Housing Levy rates against current KRA / NSSF / SHA guidance.

## 9. Backups (do this before entering real data)

```bash
sudo cp deploy/backup.sh /usr/local/bin/eazy-hr-backup && sudo chmod 755 /usr/local/bin/eazy-hr-backup
sudo install -d -o postgres -m 700 /var/backups/eazy-hr
echo '30 1 * * * postgres /usr/local/bin/eazy-hr-backup' | sudo tee /etc/cron.d/eazy-hr-backup
sudo -u postgres /usr/local/bin/eazy-hr-backup && ls -l /var/backups/eazy-hr    # test it now
```

Backups stay on the same machine. Copy them off the server regularly (e.g. `scp` or your provider's snapshots).

Restore (into an empty `eazy_hr` database, so the tables belong to the app user):
`gunzip -c /var/backups/eazy-hr/eazy_hr-DATE.sql.gz | psql -h localhost -U eazyhr eazy_hr` (asks for the DB password).

---

## Updating to a new version

From GitHub (option A):

```bash
sudo -u eazyhr git -C /opt/eazy-hr pull
sudo bash /opt/eazy-hr/deploy/update.sh
```

From an archive (option B): copy it to `/tmp`, then
`sudo tar -xzf /tmp/eazy-hr-release.tar.gz -C /opt/eazy-hr && sudo bash /opt/eazy-hr/deploy/update.sh`.

Either way the server's `.env` is kept.

## Optional: move your current Windows data instead of starting clean

Your local database holds **demo data**, so a clean `db:setup` is normally what you want. To copy it anyway,
skip `npm run db:setup` in step 4 and instead, on Windows (from PostgreSQL's `bin` folder):

```powershell
pg_dump -h localhost -p 5434 -U postgres -Fc -f eazy_hr.dump eazy_hr
scp eazy_hr.dump YOUR_USER@SERVER_IP:/tmp/
```

On the server:

```bash
sudo -u postgres pg_restore --no-owner --role=eazyhr -d eazy_hr /tmp/eazy_hr.dump && rm /tmp/eazy_hr.dump
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| Login page just reloads | You're on `http://` with `COOKIE_SECURE=true`: enable HTTPS (step 7). |
| 502 Bad Gateway | App not running: `sudo journalctl -u eazy-hr -n 50` |
| `/api/health` says database unavailable | Check `PG*` values in `.env`; `sudo systemctl status postgresql` |
| Build killed / out of memory | Add swap (step 1). |
| Wrong "today" / dates | `APP_TIME_ZONE` in `.env` (default `Africa/Nairobi`). |

Live logs: `sudo journalctl -u eazy-hr -f`
