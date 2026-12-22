# Phase 8 handoff

## AWS Free Plan (current target)

Skip the Google and Azure steps below for AWS. In PowerShell from the repository root run the following.

    docker run --rm -it -v kb-aws:/root/.aws public.ecr.aws/aws-cli/aws-cli:latest login --remote --region ap-south-1
    node --test deploy/aws-check.test.mjs
    node deploy/aws-check.mjs

Use the AWS browser login privately. Protect the local Docker volume containing temporary session credentials. The check queries the account plan in us-east-1 and reads Mumbai instance eligibility and default subnet availability. It creates no cloud resources. Review the remaining USD balance against an estimate for on-demand t3.small with standard CPU credits, EBS, public IPv4 and transfer through 31 January IST. Allow headroom for traffic and other usage. Free Tier eligibility still consumes credits. Check the [AWS plan rules](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) and avoid paid upgrades, Organizations, Control Tower and paid-only offers. Exhaustion or expiry ends the Free Plan and can interrupt service.

The Azure and Google commands are alternatives only. The Google release launcher does not deploy to AWS.

## Google Cloud cost gate

Use a dedicated project on an active [Google Cloud Free Trial](https://cloud.google.com/free/docs/free-cloud-features) with sufficient credit and time remaining through 31 January. Check the billing console first. Never upgrade to paid billing. Resources consume credits including VM, disk, external IP and network traffic. Trial expiry or exhaustion can take the site down. The script cannot verify trial status. Check the balance and usage daily. Use Workers Free only, with a scoped Workers AI token. Stop other AI-enabled copies to preserve the shared daily allowance.

## Deploy without a Git push

From the repository root, use Node 24 and Docker Desktop with Linux containers. Keep Cloudflare credentials in the ignored local .env. Use a clean checkout and review the committed files. Run these in PowerShell.

    docker build -f deploy/Dockerfile.gcloud -t kb-gcloud-cli deploy
    node deploy/release.mjs rehearsal check
    docker run --rm -it -v kb-gcloud:/root/.config/gcloud gcr.io/google.com/cloudsdktool/google-cloud-cli:stable gcloud auth login --no-launch-browser

Enter the verification code privately in that terminal. Protect the Docker volumes containing the Google login and SSH keys. The operator needs permission to enable services, create Compute infrastructure, SSH and use IAP tunnels. After confirming both free plans, substitute the dedicated project ID.

    node deploy/release.mjs PROJECT_ID create --confirmed-free-trial-and-workers-free

The create command provisions one Mumbai e2-medium, 30 GB boot disk, regional IP, dedicated subnet, public HTTP/HTTPS and IAP-only SSH. It uploads a Git archive over SCP and passes only the two Workers settings over SSH stdin. The installer generates a separate database password on first run. Caddy requests HTTPS for a free sslip.io hostname based on the reserved address. This depends on third-party DNS and certificate issuance. Verify the resulting domain before sharing it.

Use create once. If provisioning fails partway, inspect the dedicated project's resources before retrying. Once the VM and address exist, use upload in place of create. Keep the same project, IP and Compose project name. For rollback use upload from a clean checkout of a known good commit after checking database compatibility. Back up PostgreSQL before schema changes. Never remove the data volume during an update.

## Verification

Replace HOST with the exact HTTPS hostname. Use a clock-synchronized machine. The contract check creates a fan, places a real pick and posts a benign chat message. A private VERIFY_ADMIN_TOKEN also exercises admin success. Keep that token out of shell history and revoke it after use.

    node verify.ts https://HOST
    node probe.ts https://HOST 12
    node catchup-probe.ts https://HOST

Check a fresh private browser, two tabs, a complete T10 loop, network loss mid-over, install and offline reload. Verify voice and push on real supported devices. Check health and advancing lastSeq daily. If health succeeds but the sequence stalls, inspect web and db logs. From a private root shell on the VM use the following commands.

    cd /opt/krikbuzz/current
    docker compose -p krikbuzz --env-file ../runtime.env -f compose.yaml -f compose.release.yaml ps
    docker compose -p krikbuzz --env-file ../runtime.env -f compose.yaml -f compose.release.yaml logs --tail 80 web db
    df -h

After the required hosting window, save any needed backups and retire the dedicated resources including the address and disk. Revoke credentials no longer in use.

## Rehearsal evidence, 22 December

Local Docker with a trusted test CA and Caddy passed the HTTPS contract including admin access, real Workers AI chat and grounded top score. Across 50 clients, 600 live receipts matched with 18 ms maximum observed latency. Reconnect recovered 162 through 164 and continued through 166. A rebuild preserved the database. In a sample of 49 captions, Granite selected 45 and local fallback supplied four. All 44 unit tests and five integration suites passed. Chromium passed offline recovery and layout checks at four widths. Speech and push were simulated.

Public deployment, external latency, physical devices and uninterrupted hosting remain unverified. SUBMISSION.txt is a three-line draft. Recheck against the live product before submitting. Publish the repository only after separate authorization. Preserve genuine commit dates and verify public links before the form locks.

## Azure for Students preflight

For Azure skip the Google provisioning steps. Run from PowerShell at the repository root with Docker Desktop running.

    docker run --rm -it -v kb-azure:/root/.azure mcr.microsoft.com/azure-cli:latest az login --use-device-code
    docker run --rm -v kb-azure:/root/.azure --mount "type=bind,source=$((Get-Location).Path)\deploy,target=/deploy,readonly" mcr.microsoft.com/azure-cli:latest bash /deploy/azure-check.sh centralindia

The read-only check requires the default student subscription name, enabled status and an active spending limit. A renamed subscription needs manual review. Check the Education portal balance, expiry, regional restrictions and estimated compute, IP, disk and outbound traffic costs through 31 January before provisioning. The check creates no resources. Protect the login volume.

