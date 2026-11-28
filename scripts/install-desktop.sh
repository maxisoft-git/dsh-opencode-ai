#!/usr/bin/env bash
# Install a packed build into the Desktop profile, with a timestamped backup.
#
# The profile pins the plugin by tarball path under $DSH_HOME/vendor, so the
# tarball is copied there first and the dependency spec is rewritten to it.
set -euo pipefail

PROFILE="$HOME/.dsh/profiles/desktop"
VENDOR="$HOME/.dsh/vendor"
TARBALL="${1:?usage: install-desktop.sh <tarball>}"
TS="$(date +%Y%m%d-%H%M%S)"

[ -d "$PROFILE" ] || { echo "no profile at $PROFILE" >&2; exit 1; }
[ -f "$TARBALL" ] || { echo "no tarball at $TARBALL" >&2; exit 1; }
mkdir -p "$VENDOR"
NAME="$(basename "$TARBALL")"
cp "$TARBALL" "$VENDOR/$NAME"

cd "$PROFILE"
cp package.json "package.json.bak-$TS"
cp cordis.patch.yml "cordis.patch.yml.bak-$TS"
echo "backups written with suffix .bak-$TS"

node - "$PROFILE" "$VENDOR/$NAME" <<'NODE'
const fs = require('node:fs')
const [dir, tarball] = process.argv.slice(2)
const pkgPath = `${dir}/package.json`
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
pkg.dependencies['dsh-opencode-ai'] = `file:${tarball}`
const bundles = pkg.dsh.profile.bundles
if (!bundles.includes('dsh-opencode-ai')) bundles.push('dsh-opencode-ai')
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`)

const patchPath = `${dir}/cordis.patch.yml`
const lines = fs.readFileSync(patchPath, 'utf8').split('\n')
const ai = lines.findIndex(line => line.trim() === '- id: opencode-ai')
if (ai === -1) {
  const legacy = lines.findIndex(line => line.trim() === '- id: opencode-go')
  if (legacy === -1) throw new Error('neither the opencode-ai nor the opencode-go patch row was found')
  lines[legacy] = lines[legacy].replace('opencode-go', 'opencode-ai')
  if (!lines[legacy + 1].includes('dsh-opencode-go')) throw new Error(`unexpected row shape: ${lines[legacy + 1]}`)
  lines[legacy + 1] = lines[legacy + 1].replace('dsh-opencode-go', 'dsh-opencode-ai')
  fs.writeFileSync(patchPath, lines.join('\n'))
  console.log('patched row:', lines[legacy].trim(), '|', lines[legacy + 1].trim())
} else {
  console.log('patch row already points at the fork')
}
NODE

pnpm install --silent
echo "dependency installed from $VENDOR/$NAME"

node - "$PROFILE" <<'NODE'
const fs = require('node:fs')
const [dir] = process.argv.slice(2)
const installed = `${dir}/node_modules/dsh-opencode-ai`
const meta = JSON.parse(fs.readFileSync(`${installed}/package.json`, 'utf8'))
const iconPath = `${installed}/${meta.icon}`
const checks = {
  installed: fs.existsSync(installed),
  version: meta.version,
  iconField: meta.icon,
  iconPresent: fs.existsSync(iconPath),
  bundleListed: JSON.parse(fs.readFileSync(`${dir}/package.json`, 'utf8')).dsh.profile.bundles.includes('dsh-opencode-ai'),
  patchRow: /- id: opencode-ai\n\s+name: dsh-opencode-ai/.test(fs.readFileSync(`${dir}/cordis.patch.yml`, 'utf8')),
}
console.log(JSON.stringify(checks, null, 1))
if (!checks.installed || !checks.iconPresent || !checks.bundleListed || !checks.patchRow) process.exit(1)
NODE

echo "INSTALL OK"
