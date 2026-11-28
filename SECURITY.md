# Security policy

## Reporting a vulnerability

Report privately through GitHub Security Advisories on
<https://github.com/maxisoft-git/dsh-opencode-ai/security/advisories/new> — do not open a public issue
for a vulnerability. Please include the plugin version, your DSH version, the steps to
reproduce, and what an attacker gains.

Expect an acknowledgement within 7 days. A confirmed vulnerability is fixed in a patch
release and described in `CHANGELOG.md`; reporters are credited unless they ask not to be.

## Supported versions

The `0.2.x` line receives security fixes; the latest published version always does. Earlier
lines — including the `0.3.x` and `0.4.x` releases published under the previous name
`dsh-opencode-go` — are not patched.

## Data, network and permissions

The per-plugin report — what the plugin reads, what leaves the machine, which hosts it
contacts, and which DSH services and filesystem paths it uses — is in
[`SECURITY-AUDIT.md`](SECURITY-AUDIT.md). It records the audit performed before the first
public release, its findings and their fixes.

## Free channel

The Free channel is off by default and is an explicit opt-in. When it is enabled, requests
are sent to the upstream public Free endpoint with the official OpenCode CLI's User-Agent:
the plugin presents itself as that client. This may violate upstream terms of service and
may trigger rate limiting, abuse controls or account restrictions; enabling it means
accepting that risk. It is not intended for production or large-scale automation.

## Scope

The plugin runs inside your DeepSeek Harness profile with the permissions of that process.
Vulnerabilities in DSH itself belong to the DSH project, and vulnerabilities in the upstream
`dsh-opencode-go` project belong there; vulnerabilities in this plugin's code, manifest, or
packaging belong here.
