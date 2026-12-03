# Scheduler infrastructure

The application is designed to run from the same Docker image on DigitalOcean,
AWS, Azure, or a self-hosted Docker host.

The first trial target is a self-managed DigitalOcean Droplet in Toronto,
provisioned with Terraform, running the production app and PostgreSQL through
Docker Compose. See [the deployment runbook](../deployment/README.md).

For the home server, ownCloud storage, hosted alternatives, and Victoria fibre
options, see the private planning notes.
[Parish Server Hosting and Victoria Fibre](https://chatgpt.com/space/page_224ae75c4048819195271ce83e35dc56)

- `digitalocean-droplet/`: the new trial configuration. DNS stays at Coolcom.
- `digitalocean/`: the earlier App Platform + managed PostgreSQL alternative;
  retained for reference, not ready to apply without production review.

Terraform provisions infrastructure. Container releases, database initialization
and migrations remain separate operations. The production image currently
applies migrations on application startup; back up before each release.

## Deployment contract

The application expects:

- `DATABASE_URL`
- `NEXT_PUBLIC_APP_NAME`
- Google OAuth credentials, authentication secret and administrator email
- hostname, HTTPS certificate contact and a production image reference

Do not put production secrets in Git or `terraform.tfvars`. Supply them through
the CI secret store or an encrypted deployment variable.

Do not put application/database secrets into Droplet user-data or Terraform
variables. Terraform state and plans are sensitive operational files: keep them
outside Git, restrict access, and back up state securely. Commit the generated
provider lock file after Terraform initialization and review.
