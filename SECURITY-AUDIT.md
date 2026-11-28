# Security audit — dsh-opencode-ai

**Version audited:** 0.2.0 · **Date:** 2026-11-28 · **Reviewed by:** the read-only
`security-audit` agent preset in DeepSeek Harness.

**Method:** a scoped static review of the manifest, patch, packaging scripts, the client-bundle
loader contract and the credential path, plus the publication hygiene checks the repository
already ships (`check-pack`, `check-source`, `installed-smoke`, 1128 tests green). The provider
core, the vendored SDKs and the client UI were reviewed for their boundaries only — see
"Coverage" at the end.

## Data flow

- Inference: `POST <baseURL>/chat/completions` (default `https://opencode.ai/inference/go/v1`) with
  `Authorization: Bearer <key>`. The request carries the conversation sent to the model.
- Model catalog: `GET` the same base URL; discovery sends **no** key.
- Usage: the same key is sent as a bearer to `https://opencode.ai` (the origin is asserted) and,
  when you export usage, to the Console CSV URL you copy.
- The Free channel (off by default) talks to `https://opencode.ai/inference/v1` and identifies
  itself with the official CLI's User-Agent — see `SECURITY.md`.

Keys are never stored in settings: the settings document holds only the credential *reference*
name; the value lives in the DSH credential store and is resolved at request time, falling back
to the launch environment when that service is absent.

## Findings and fixes

| id | severity | problem | fix |
|---|---|---|---|
| OC-1 | medium | `SECURITY.md` described another project and a version line that never existed (`dsh-opencode-go`, `0.4.x`). | Rewritten for this package: supported `0.2.x`, earlier lines explicitly unsupported, scope names the upstream project where issues belong there. |
| OC-2 | low | `THIRD_PARTY_NOTICES.md` attributed derived MIT portions to the old project name. | Corrected, with a sentence recording the rename; `LICENSE` now carries the upstream copyright lines next to this edition's. |
| OC-3 | low | A self-signed private key and its certificate were committed under `tests/fixtures/`. | Both removed; `tests/support/localhost-tls.ts` generates a throwaway P-256 identity per test run in a temporary directory. |
| OC-4 | low | A prebuilt `.tgz` and `.npm-cache` sat in the working tree. | Not shipped: the publication copy is built from tracked files only, and the first commit is a fresh history. |
| OC-5 | low | CI had no secret scanning, for a plugin whose subject is API keys. | A `secret-scan` job runs gitleaks 8.30.1 (official release, SHA-256 pinned) on push and pull request. |
| OC-6 | low | The credential write path is reachable from the browser half. | Read direction is clean (the page only receives `describe()` metadata: configured/writable, never a value). The write path relies on DSH's own remote authorisation — recorded here as a dependency, not changed. |
| OC-7 | info | The Free channel impersonates the official CLI and may violate upstream terms. | Default off; disclosed in `SECURITY.md` and the README. |

## Verified guarantees

- No local HTTP endpoint of its own (`inject = ['llm']`); the only listener is the Free channel's SOCKS tunnel bound to `127.0.0.1:0`.
- Keys never enter the settings document or the browser bundle: only reference names are persisted, and the client sees `{configured, writable}` metadata.
- Credentials embedded in `baseURL`, `freeBaseURL` or `proxyURL` are rejected at validation and stripped from diagnostics.
- Error redaction covers exact key variants (including base64 `user:pass`), `Bearer`/`Basic`, authorization/cookie headers and generic `api_key|token|password|secret` patterns; error bodies are read with a 1 s timeout and a 16 KiB cap.
- The build fails if the patched upstream SDK text changed, and `check-pack` asserts that `SECURITY.md`, `THIRD_PARTY_NOTICES.md`, `lib/index.js`, `lib/client.js` and the vendor licences are present in the tarball.
- CI is least-privilege: `permissions: contents: read`, actions pinned by commit SHA, `--ignore-scripts` on every install.
- `installed-smoke` cannot reach the network: a global `fetch` wrapper throws for any host other than `127.0.0.1`.
- The client half contains no `eval`, `new Function`, `innerHTML` or `dangerouslySetInnerHTML`.

## Coverage and residual risk

Reviewed: `package.json`, `cordis.patch.yml`, `SECURITY.md`, `THIRD_PARTY_NOTICES.md`,
`scripts/*`, the client-bundle build contract and `build-info.json`, the credential and
redaction paths, and the packaging checks. Not reviewed: the provider/adapter core
(catalog, conversion, streaming, Anthropic/OpenAI clients, pricing, usage parsing), the client
UI components, test bodies, and the vendored `@earendil-works/pi-ai` and `@google/genai`
bundles.

A model provider sees your prompts by definition: only configure a provider you trust, and note
that the same API key is used for inference and for the usage console. The Free channel's
User-Agent impersonation is a deliberate, default-off choice that may conflict with the upstream
terms of service.

Testing the TLS paths now needs an `openssl` binary on `PATH` (macOS LibreSSL, OpenSSL 3/4, and
the Git-for-Windows/OpenSSL-Win64 locations are probed); it is a test-time dependency, not a
runtime one.
