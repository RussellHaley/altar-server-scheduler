# VPS01 website deployment plan

> **Scheduler migration complete.** The operator confirmed that `rota.sjhn.ca` has moved to VPS01. The DigitalOcean stop point and scheduler cutover steps below are historical. This update covers only the scheduler.

Run one shared Caddy instance on `vps01.winlua.net` for the scheduler, the VFGPA Airsoft inventory, and the main WinLua site. Each site will have its own deployment so it can be updated independently. Move the scheduler after the new VPS has proven it can serve HTTPS and restore the scheduler database.

## Historical scheduler stop point

Resume at **taking the scheduler backup on DigitalOcean**. Before any live image change, reboot, migration or DNS change, identify the running trial Compose project and database, take a PostgreSQL custom dump, and verify the off-server copy and its checksum. Check the dump catalog with `pg_restore --list`, then prove recovery with an isolated restore. The current deployment uses the `sjhn-scheduler-trial` Compose project under `/opt/sjhn-scheduler`, with database `scheduler`. The existing production backup script defaults to the production profile, so use the verified trial project for this dump. Record the source image IDs, Git revision, current DNS targets and where to retrieve the previous release and secrets. Confirm a separate Airsoft backup before changing its database or rebooting VPS01.

## Prepare, tag and deploy the patch releases

1. **Review the patch set and scan previews.** Verify Node 22.24.0, the patched Debian glibc version and the VFGPA migration image's Effect version. Scan the Caddy build with the updated Go dependencies and the patched PostgreSQL build. Check for vendor fixes for remaining matches, and confirm the installed kernel and pending reboot on each host. Keep the [coverage review](../servarica-vps-infra/artifacts/review-2026-12-10/review.md) and [preview verification](../servarica-vps-infra/artifacts/patch-preview-2026-12-10/verification.md) private.
2. **Choose what goes in each release.** Both app working trees contain feature work. For a security-only update, use an isolated worktree from the deployed source and bring over only the reviewed security changes and compatible deployment tooling. Review the scheduling assistant and Airsoft photo changes independently before including them. The scheduler workflow is currently nested under `scheduler-app/.github/workflows`. Decide separately whether to enable GitHub Actions at the repository root.
3. **Commit and tag each approved source tree.** Check existing local and remote tags. Use the next annotated `vYYYY.MM.N` tag in each repository. The scheduler's known local baseline is `v2026.12.6`, making `v2026.12.7` the candidate if it is still available. Choose remote or private backup storage for the two local-only repositories. Record each app and infrastructure tag, full commit and matching image references. Build from a clean checkout of each tag. If a release needs a correction, use a new tag.
4. **Build the final bundles from those tags.** Run the scheduler's `bash deployment/scripts/build-vps-release.sh TAG TAG`, VFGPA's `bash deployment/scripts/build-release.sh TAG TAG`, and the infrastructure repository's `bash scripts/build-release.sh TAG --build-patched` from the selected tagged checkout. Verify checksums, scan results, expected versions and image manifests on the build machine. Transfer and verify the same archives on the destination. Retain both the previous images and the approved recovery artifacts.
5. **Patch hosts and edge in separate maintenance steps.** Review Ubuntu update candidates, confirm the backups, and reboot one host at a time. Check the running kernel and both public endpoints after each change. On Servarica adopt the shared Caddy checkout while preserving `vps01-edge`, its certificate volumes and the working Airsoft route. Validate the Caddy configuration with the exact image before replacement. If the scheduler will continue serving from DigitalOcean during rehearsal, use the approved patched artifacts there under its existing trial project. Keep the old scheduler available until the move is accepted.
6. **Deploy with evidence.** On VPS01 supply the verified release directory to the app deployment script. It checks the package and image fingerprints before running the migration. Rehearse under a temporary hostname with TLS, exercise sign-in, read and write sample data using the runtime role, then follow the cutover and rollback steps below. Keep Airsoft on its current PostgreSQL service until the scheduler is stable and Airsoft has its own verified restore and migration window.

## Server layout

| Directory on the VPS | Project | What runs there |
| --- | --- | --- |
| `/opt/web/servarica-vps-infra/edge` | Caddy | The public proxy, one hostname configuration per site, and persistent certificate storage |
| `/opt/web/servarica-vps-infra/postgres` | Shared PostgreSQL | Separate scheduler and inventory databases, roles and backups |
| `/opt/web/sjhn-scheduler` | Scheduler | The scheduler app and migration job |
| `/opt/web/vfgpa-airsoft` | VFGPA Airsoft | The inventory app and migration job |
| `/opt/web/winlua` | WinLua | Static site files served directly by Caddy, or an independent app if the site needs a runtime |

Caddy owns ports 80 and 443. Give each dynamic app its own Docker network shared with Caddy and a stable service alias such as `scheduler-web` or `airsoft-web`. Each app reaches shared PostgreSQL through its own private database network. PostgreSQL publishes no host port. If WinLua is static, mount only its published files into Caddy as read-only.

Keep the Caddy configuration and Compose files in Git. Keep certificate storage on a persistent volume, and keep site secrets in private files on the VPS. Validate and reload Caddy when a hostname or upstream route changes. Updating an app image uses its existing route. [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https) · [Caddy configuration reload](https://caddyserver.com/docs/command-line#caddy-reload)

## Release and backup routine

- Build versioned app images off the VPS and record their source commits. Deploy one Compose project at a time and keep the preceding image available.
- Back up each database before schema changes. Schedule independent, encrypted off-server backups of both databases and the configuration and secrets needed to restore them. Verify each restore before relying on it.
- Keep an eye on combined memory and disk usage, backend uptime, and backup success. The VPS has about 4 GB of RAM, so build images elsewhere and measure the apps together before increasing their resource allocations.
- Leave the existing DigitalOcean scheduler deployment available through the move. The new configuration will put the scheduler and airsoft app behind the shared Caddy project, while their existing deployment files provide the starting point. [Scheduler deployment notes](deployment/README.md)

## Rollout order

1. **Adopt the existing shared proxy.** Preserve its project name, certificate volumes and live Airsoft route. Confirm public HTTPS during the move to the infrastructure checkout.
2. **Prepare shared PostgreSQL.** Create the private networks and scheduler database. Inventory already serves HTTPS with file-based pilot sign-in. Keep its current database through scheduler cutover. WinLua can be brought up independently.
3. **Rehearse the scheduler move.** Restore a backup to the new scheduler database and configure the current sign-in mode, session secret, and MCP settings securely. Use a temporary hostname with matching test settings where required. Check the calendar, administrator sign-in, MCP previews and Approvals, and the Scheduling Assistant.
4. **Move `rota.sjhn.ca`.** Schedule a short write pause on the old scheduler, take a final database dump, and restore it on the VPS. Set the public hostname and authentication and MCP origins to `https://rota.sjhn.ca`, switch DNS, and verify HTTPS and sign-in before reopening writes. Keep the old instance paused while DNS converges.
5. **Keep a rollback window.** Before writes reopen, the old instance and its final data are available if the cutover fails. After the new site accepts writes, preserve those records and reconcile the databases before sending traffic back to the old instance.

## Decisions before setup

- Choose a temporary scheduler rehearsal hostname.
- Confirm whether WinLua will be static or run its own application.
- Confirm the off-server backup destination and retention period. Agree on the scheduler cutover window after the restore rehearsal.

## Shared infrastructure decision

Use one PostgreSQL 17 service with separate databases and migration/runtime
roles. The sibling `servarica-vps-infra` repository owns Caddy, PostgreSQL,
backup and logging configuration. Bring the scheduler onto shared PostgreSQL
first. Keep the existing inventory database during scheduler cutover, then
migrate inventory in a separate window. Each app retains its own release and
deployment scripts. Archive CycloneDX, native Syft and Grype output with the
release bundle in private artifact storage.
