# DigitalOcean trial deployment

## Release versions

Use `vYYYY.MM.N` for scheduler releases. `YYYY` is the four-digit release year,
`MM` is the two-digit release month, and `N` is the release number within that
month. Start at `1` each month and increase by one for every release, including
fixes. For example, `v2026.12.1` is followed by `v2026.12.2`, and the first
January release is `v2027.01.1`.

Check both local and remote tags before choosing the next number. Create an
annotated Git tag on the release commit and push it to `origin` with `master`.
If the tagged release needs a fix, give the fix a new version and keep the
existing tag on its original commit.

Build the app image from a clean checkout of the tagged commit and use the same
version as the image tag. The build script sets the version displayed in the
app and records the version and source commit as OCI labels. Keep prior image
tags on the server for rollback.

The version in **Help → About** comes from Git when the image is built. A clean
tagged commit displays the release tag. Other commits display the nearest
reachable release tag plus the abbreviated commit, such as
`v2026.12.6+gabc1234`. Uncommitted files in the app's Docker build context add
`_dirty`; Docker exclusions and files outside the app context are excluded
from this check. The full source commit is also shown in Help.

Use `bash deployment/scripts/build-app-image.sh IMAGE_TAG` to build with the
same metadata when an SBOM is not needed.

## Priority security patches after v2026.12.2

Patch these findings as soon as a fix can be verified. Prioritize Caddy because
it handles public traffic. Ship verified fixes in a new versioned release.

- [ ] **Caddy.** Replace the current binary with a build that includes the
  [upstream dependency fixes](https://github.com/caddyserver/caddy/commit/31f9f0cb99491fdd1a27f82793b78d216c5b2a76)
  for `golang.org/x/net` (GO-2026-6860), `klauspost/compress` (GO-2026-6865)
  and Go JOSE v3 (CVE-2026-116587), and uses a Go toolchain that fixes
  GO-2026-6859. Use a stable release containing the fixes when available. If
  patching sooner, build from a pinned upstream commit. Validate the Caddyfile
  and rescan the resulting image before rollout.
- [ ] **Node.js.** Check the [December 9, 2026 Node 22 security release](https://nodejs.org/en/blog/vulnerability/december-2026-security-releases)
  as soon as it ships, update the pinned base image, and verify the embedded
  OpenSSL with `node -p 'process.versions.openssl'`. The audited image's Debian
  OpenSSL is 3.5.10, while Node itself embeds 3.5.9.
- [ ] **Debian and Alpine packages.** Track the remaining Debian 13 advisories
  in the scheduler image and the BusyBox finding (CVE-2025-60876) in Caddy
  and PostgreSQL. Apply vendor fixes when available. Check which flagged
  components the runtime needs before removing packages or changing base images.

For each replacement image, use [`scan-image.sh`](scripts/scan-image.sh) with
an updated Grype database. Keep the fresh CycloneDX SBOM and the Grype report
with the release, and confirm the targeted findings cleared. The December 6
audit reports are in the local `deployment/artifacts/v2026.12.2/` directory.

## Trial with HTTPS and a passcode

For a scheduler-only trial, create an Ubuntu 24.04 x64 Droplet in Toronto with
your SSH key. Allow inbound TCP ports 80 and 443 and restrict SSH to operator IPs. Existing
`infra/digitalocean-droplet/cloud-init.yaml` can install Docker and Compose
through the Droplet's user data. Wait for `cloud-init status --wait` over SSH.

The trial uses the same Caddy configuration as production. Point the trial
hostname's DNS record at the Droplet before deploying. Caddy obtains and renews a
Let's Encrypt certificate and redirects HTTP to HTTPS. Next.js and PostgreSQL
are reachable only inside Docker. Use synthetic data and a disposable passcode.
Sign-in uses a read-only JSON file containing passcode digests.

From the repository root, build the app, patched PostgreSQL and Caddy images
with their SBOMs, then transfer all three images directly to the Droplet. Install
Docker and Syft on the build machine. Set `trial_droplet_ip` to the Droplet's
public IPv4 address first.

```bash
bash deployment/scripts/build-release.sh sjhn-scheduler-trial:local \
  deployment/artifacts/sjhn-scheduler-trial.cdx.json && \
bash deployment/scripts/build-postgres-release.sh sjhn-postgres:17-alpine-security-20261205 \
  deployment/artifacts/sjhn-postgres-17-alpine-security-20261205.cdx.json && \
  bash deployment/scripts/build-caddy-release.sh sjhn-caddy:alpine-security-20261205 \
  deployment/artifacts/sjhn-caddy-alpine-security-20261205.cdx.json && \
  docker save sjhn-scheduler-trial:local sjhn-postgres:17-alpine-security-20261205 \
  sjhn-caddy:alpine-security-20261205 | gzip | \
  ssh "root@$trial_droplet_ip" 'gunzip | docker load'
ssh "root@$trial_droplet_ip" 'install -d -m 700 /opt/sjhn-scheduler'
tar -C deployment -cf - compose.trial.yaml Caddyfile scripts/deploy.sh scripts/verify-https.sh |
  ssh "root@$trial_droplet_ip" 'tar -xf - -C /opt/sjhn-scheduler'
```

On the Droplet, set `trial_hostname` to the DNS name and provision trial secrets
if this is a new deployment. Keep this terminal's passcode for signing in as
`admin@example.test`.

```bash
cd /opt/sjhn-scheduler
umask 077
mkdir -p -m 0700 .trial-auth
trial_passcode=$(openssl rand -hex 32)
trial_digest=$(printf '%s' "$trial_passcode" | sha256sum | cut -d ' ' -f 1)
printf '{"admin@example.test":"%s"}\n' "$trial_digest" > .trial-auth/accounts.json
chmod 0444 .trial-auth/accounts.json
cat > .env.trial <<EOF
SCHEDULER_HOSTNAME=$trial_hostname
TRIAL_DB_PASSWORD=$(openssl rand -hex 32)
TRIAL_AUTH_SECRET=$(openssl rand -hex 32)
EOF
bash scripts/deploy.sh trial
docker compose --env-file .env.trial -f compose.trial.yaml exec app ./node_modules/.bin/tsx prisma/seed.ts
printf 'Trial passcode: %s\n' "$trial_passcode"
unset trial_passcode trial_digest
```

Open `https://<trial-hostname>/signin`. For an existing HTTP trial, replace
`TRIAL_PUBLIC_URL` with `SCHEDULER_HOSTNAME` in `.env.trial`, keeping the existing
database password, release image and database volume. To rotate the trial passcode
and invalidate existing sessions, update the digest and `TRIAL_AUTH_SECRET`
and redeploy.

Set `SCHEDULER_POSTGRES_IMAGE` and `SCHEDULER_CADDY_IMAGE` in `.env.trial` to the
tags you transferred, or keep the default patched tags. The deploy script checks
that both images are loaded before starting. For each release, use versioned
image tags and keep the previous tags for recovery. Run the same deploy script
for every release. It validates Compose and Caddy, waits for container health,
reloads the Caddyfile, and then
checks the HTTP redirect and trusted HTTPS from the deployment host. Run
`bash deployment/scripts/verify-https.sh <hostname>` from outside the Droplet to
verify public access. Keep Caddy's `caddy-data` volume across releases so it can
reuse certificates and renewal state. Configure uptime and certificate-expiry
alerts from outside the Droplet so a host or network outage can still be detected.

## Production with Google sign-in

Prepared configuration only: no resources have been created. The initial target
is one 4 GB Ubuntu 24.04 LTS Droplet in Toronto. Its base plan is currently about
USD 24/month, excluding provider backups, off-server backup storage, tax and domain
costs. Confirm the current quote before applying Terraform. This is a single
server, without automatic failover. A stopped Droplet continues to incur charges.

`sjhn.ca` registration and DNS hosting remain at Coolcom. The scheduler hostname
is `rota.sjhn.ca`. Purchasing a mailbox or moving nameservers is unnecessary.
This deployment is portable to a dedicated Linux PC later.

## 1. Review and provision infrastructure

Finish repairing the development VM before installing Terraform. No `doctl` is
required. Upload an SSH public key in DigitalOcean's control panel; keep the
private key on your own computer. Enable account MFA and billing alerts.

From the repository root, once Terraform is available:

```bash
cd infra/digitalocean-droplet
cp terraform.tfvars.example terraform.tfvars
```

Edit the key fingerprint and your actual public IPv4 CIDR (`address/32`). The
example address cannot be used to connect. Keep SSH restricted to operator IPs;
update the firewall through Terraform if your home IP changes. Ports 80 and 443
are public, while 3000 and 5432 have no public rules or container bindings.

Supply `DIGITALOCEAN_TOKEN` through a secure environment or credential manager,
not a tracked file, command-line argument, chat message or cloud-init. Use a
scoped token with only the permissions necessary to manage these resources.

```bash
terraform init
terraform fmt -check
terraform validate
terraform plan -out=trial.tfplan
```

Review the plan, server size, region, costs and firewall before the separately
authorized `terraform apply trial.tfplan`. Recreate the plan if configuration
changes. Local state/plans are ignored by Git but still sensitive: restrict their
permissions and store a secure backup. Commit `.terraform.lock.hcl` once reviewed.
Do not apply the older `infra/digitalocean/` configuration at the same time.

Cloud-init installs Docker/Compose from Ubuntu's repositories and configures
key-only SSH. It contains no application secrets and starts no scheduler. After
provisioning, connect using the Terraform output and wait for:

```bash
cloud-init status --wait
docker compose version
```

Review cloud-init failures before proceeding. The initial operator is root over
restricted, key-only SSH; app processes run as the image's unprivileged app user.

## 2. Build a deliberate production release

Build on the development or CI machine with Docker and Syft. Choose a registry
and a unique release tag, and authenticate to the registry without putting
tokens in Git.

```bash
bash deployment/scripts/build-release.sh ghcr.io/YOUR-OWNER/sjhn-scheduler:RELEASE \
  deployment/artifacts/sjhn-scheduler-RELEASE.cdx.json && \
bash deployment/scripts/build-postgres-release.sh \
  sjhn-postgres:17-alpine-security-20261205 \
  deployment/artifacts/sjhn-postgres-17-alpine-security-20261205.cdx.json && \
  bash deployment/scripts/build-caddy-release.sh \
  sjhn-caddy:alpine-security-20261205 \
  deployment/artifacts/sjhn-caddy-alpine-security-20261205.cdx.json && \
  docker push ghcr.io/YOUR-OWNER/sjhn-scheduler:RELEASE
```

The script builds the Linux/amd64 runner image and inventories it directly by
its Docker image ID. PostgreSQL stays on major version 17 and updates packages
in the pinned Alpine base. Keep all three CycloneDX 1.6 JSON files with the release.
Transfer the PostgreSQL and Caddy images to the deployment host or publish them
to a registry you control. Record the app registry manifest digest after the push for deployment using
`registry/image@sha256:...`. To scan the resulting SBOM, run
`grype sbom:deployment/artifacts/sjhn-scheduler-RELEASE.cdx.json`.

## 3. Configure the server, DNS and authentication

Copy the contents of `deployment/` to `/opt/sjhn-scheduler/` on the Droplet, keeping
the `scripts/` directory. Create `.env.production` from the example on the server,
with permissions 0600. The containing directory should be 0700. Never copy your
development `.env` or publish secrets in Terraform state/user-data.

Generate POSTGRES_PASSWORD and AUTH_SECRET independently using `openssl rand -hex 32`.
Use a hexadecimal database password so the connection URI needs no URL escaping.
Keep that password unchanged after initialization; changing the environment alone
does not change a password in an existing PostgreSQL volume. Set a real app image
digest, the transferred PostgreSQL and Caddy image tags, Google credentials,
bootstrap administrator email and existing certificate-contact email. For a
private app image, authenticate the server to the registry with a read-only pull
token stored in a protected Docker credential store.

In Coolcom DNS create an A record for `rota` pointing to the Terraform IPv4 output
(TTL 300 during setup). Leave other domain/mail records alone. Do not add an AAAA
record: this trial does not configure IPv6. Check public DNS before starting Caddy.

Create/configure a Google OAuth Web application client with:

- Origin: `https://rota.sjhn.ca`
- Redirect URI: `https://rota.sjhn.ca/api/auth/callback/google`
- Intended Google test users/audience and consent-screen configuration.

Local Preview is explicitly disabled. Google authentication is required; parish
access remains invitation-gated. ADMIN_EMAILS bootstraps the named administrator
on first successful Google sign-in. Domain email service is not required. Keep
invitations manual for the trial; outbound notification email is a later task.

Run from `/opt/sjhn-scheduler` on the server:

```bash
docker compose --env-file .env.production -f compose.production.yaml pull app
bash scripts/deploy.sh production
docker compose --env-file .env.production -f compose.production.yaml ps
docker compose --env-file .env.production -f compose.production.yaml logs --tail=100 app proxy
```

Caddy obtains/renews certificates and redirects HTTP to HTTPS after DNS resolves
and ports 80/443 are reachable. The app startup applies Prisma migrations. A healthy
health endpoint proves HTTP availability, not database access; test sign-in and
the administration Mass list as well. Do not print expanded Compose configuration
into public logs: it contains secrets.

## 4. Initialize the independent trial database

Load starter roles/templates once (safe to repeat):

```bash
docker compose --env-file .env.production -f compose.production.yaml exec app ./node_modules/.bin/tsx prisma/seed.ts
```

Sign in as the administrator. Use Administration → Rotas & Masses → Import Calendar
to review/import `schedule-sjhn-pdf-2026-2027.json` from the shared folder. Expected:
427 Masses in 13 unpublished monthly rotas, 29 November 2026–27 November 2027.
Import into this new trial database; do not point production at the development DB.
Validate roles, parish-local dates/times, administration access and ordinary-user
invitation acceptance before publishing any rotas. Do not use real child/profile
data until backup/restore and public-access checks have passed.

## 5. Back up and prove recovery before parish use

`bash scripts/backup.sh` creates a PostgreSQL custom-format dump in `backups/` with
private permissions and atomic completion. It never deletes earlier backups.
The dump includes accounts and personal data; encrypt/protect off-server copies.

To schedule a daily local dump on the Droplet:

```bash
install -m 0644 backup.service /etc/systemd/system/sjhn-scheduler-backup.service
install -m 0644 backup.timer /etc/systemd/system/sjhn-scheduler-backup.timer
systemctl daemon-reload
systemctl enable --now sjhn-scheduler-backup.timer
systemctl start sjhn-scheduler-backup.service
journalctl -u sjhn-scheduler-backup.service --no-pager -n 20
```

Before public launch, choose and configure off-server storage/credentials, automated
copying, retention and failure alerts. The supplied timer only creates local dumps;
it is not yet a complete backup solution. Monitor disk use until retention exists.
Optional provider backups cost extra and do not replace database dumps.

Verify a dump can be listed with `pg_restore --list` and restore it into a separate
disposable PostgreSQL 17 database with `pg_restore --exit-on-error --no-owner --no-acl`.
Compare Mass/rota/account counts and test the application against the restored DB
in an isolated environment. Do not rehearse restores against the live database.
Record the actual recovery steps and timing before accepting real parish data.

## 6. Releases, rollback and ending the trial

Back up and copy the dump off-server before releases. Review migrations, record the
old image digest, set the new digest in `.env.production`, pull and run `up -d`,
then verify health, sign-in and scheduling pages. Keep application/account errors
visible and monitor failures. An image rollback alone cannot undo a migration;
incompatible schema changes require the reviewed database recovery procedure.
Update proxy/database patch images deliberately, with backups and checks.

Never use `docker compose down -v` on the live stack. Volumes survive ordinary
container replacement but are on this Droplet's disk. Terraform's `prevent_destroy`
blocks planned server replacement/deletion, not disk failure, console deletion or
account loss. To end the experiment, first verify off-server backups, deliberately
remove the guard, review a destroy plan, delete resources and remove/update DNS.

Pending decisions: registry, operator SSH IP/key, Google OAuth setup, off-server
backup destination/retention, monitoring recipient and whether the trial will
become the parish production service. No cloud credentials or resources are needed
to review these files.

## Servarica VPS

Use the shared Caddy and PostgreSQL services managed by `servarica-vps-infra`.
Build off-host with `bash deployment/scripts/build-vps-release.sh RELEASE_TAG [GIT_REF]`.
This archives the committed app source and records the commit and image ID.
Keep the CycloneDX, native Syft, Grype findings, manifest and checksums in
private release storage alongside the image archive. Verify all files with
`sha256sum -c SHA256SUMS`, then load the archive on the VPS.

Set the applicable trial or production image tag and hostname in the app's
existing private environment file. Add `SCHEDULER_DATABASE_URL` using
`scheduler_app@db:5432/scheduler`, and provide the separate
`SCHEDULER_MIGRATION_URL` with the `scheduler_migrate` login in the deployment
shell. Run the shared host backup service before a schema update. Run
`bash deployment/scripts/deploy-vps.sh trial HOSTNAME RELEASE_DIRECTORY` (or `production`) from
the app checkout. The VPS overlay uses the app image in a one-shot migration
container and then starts the web process with runtime credentials.
The release directory must contain the transferred bundle, including checksums and manifest. The deployment verifies the loaded image before running the migration. The final health check uses local Caddy with the supplied hostname and expects the released Git revision.

### Test Web Push

Use a separate HTTPS rehearsal hostname and a disposable database. From `scheduler-app`, run `./node_modules/.bin/web-push generate-vapid-keys --json` to generate a key pair for that hostname. In the app’s private Compose environment, set `SCHEDULER_PUSH_PUBLIC_KEY` and `SCHEDULER_PUSH_PRIVATE_KEY` to the generated keys. Set `SCHEDULER_PUSH_SUBJECT` to a monitored `mailto:` contact. After migration, set `SCHEDULER_WEB_PUSH_ENABLED=true` to show **Notifications** in Household & Settings. Use distinct keys for rehearsal and production.

Enable notifications on the rehearsal phone and tap **Send Test Notification**. Check receipt with Scheduler closed, then tap the alert to open Scheduler. Check removal and sign-out on the same device. On iPhone and iPad, launch from the Home Screen before enabling. The test targets the browser that requests it, allows one send per account per minute, and expires after one minute. A successful response means the push service accepted the alert. Receipt must be checked on the phone.

### Rehearse passwordless access and schedule notices

Apply the new Prisma migrations to a disposable PostgreSQL database first. Existing JWT-only sessions require a fresh sign-in after this release. Keep the parish operator’s SSH access and the existing sign-in method available during rollout. Two enrolled administrators can approve each other’s personal password setup in **Accounts → Account recovery**. Each sets their own password. For a lost device with inbox access, disable the account, verify the owner through an independent parish contact, replace the recovery address, then re-enable and issue a new invitation.

Set the canonical HTTPS origin in `AUTH_URL`. In **Accounts**, use **Create Sign-In Account** to link the adult profile, then issue an in-person QR or email invitation. Adults can verify their recovery email, approve a second device and issue child-only access in **Household & Settings**. Pairing codes expire after 15 minutes. A guardian change retires existing child sessions and pending setup codes.

The Node.js application starts its notification worker when `SCHEDULER_DELIVERY_MODE` is `simulate` or `live`. The default is `paused`. Set `simulate` on isolated fixtures. To inspect rehearsal sign-in emails, set `SCHEDULER_TEST_MAILBOX` to a private absolute directory writable by the app. Rehearsal messages contain short-lived credentials. Restrict the directory to the operator and remove it after testing. Rehearsal mobile verification uses 000000. Keep all production provider keys out of rehearsal environments.

For live email, supply `RESEND_API_KEY` and a provider-verified `SCHEDULER_EMAIL_FROM`. For Web Push, configure the per-site VAPID values above. **Schedule notices and calls** in administration shows the worker heartbeat, pending age, delivery states and the call list. Pause the worker there during incidents. A provider acceptance is recorded independently of personal confirmation. Staff can release held deliveries after reviewing the audience and recording a reason. The default hold thresholds are 150 accounts or 400 devices per event. Override with `SCHEDULER_NOTICE_MAX_ACCOUNTS` and `SCHEDULER_NOTICE_MAX_DEVICES`. Per-device diagnostics are purged after 30 days.

For the optional urgent-text pilot, set `SCHEDULER_SMS_ENABLED=true`, a positive `SCHEDULER_SMS_DAILY_SEGMENTS`, Twilio account SID and token, Verify service SID, and Messaging Service SID. Configure the messaging service with Advanced Opt-Out and point its incoming-message POST webhook to `/api/sms/inbound` on the canonical origin. Scheduler supplies the signed status callback URL with each submission. Use the provider’s billing controls as well as the app’s volume cap. Contact the parish directly for urgent replies. Review the preview and carrier costs with the parish before enabling paid delivery. A schedule edit proceeds independently of provider availability. Changes saved through a batch can be reviewed subsequently for SMS in **Schedule notices and calls**.

Before restoring any database, set the external delivery mode to `paused` and remove live provider credentials. Keep the restored app isolated from public traffic. Discard restored pending jobs, reconcile contact changes, opt-outs and device revocations since the backup, and revoke devices whose current consent cannot be established. Rotate the app’s VAPID keys and require reconnection if compromise is suspected. Resume only after an operator checks the restored queue, origin and provider credentials.

Set `SCHEDULER_CALL_LEAD_MINUTES` to the parish’s agreed personal-contact cutoff to flag unresolved contacts. The urgent pilot uses the earlier Mass start for reschedules. Set the SMS cap from the approved per-segment cost and budget. Keep the time window, overnight policy and responsibility for checking failed deliveries under parish review.

Households choose reminders and requests for cover separately. Set `SCHEDULER_REMINDER_HOURS` to 1–168 hours ahead of Mass (default 24). Set both `SCHEDULER_QUIET_START` and `SCHEDULER_QUIET_END` to parish-local 24-hour times to defer reminders during that interval. Cancellation and explicitly approved urgent notices are independent of reminder quiet hours.
