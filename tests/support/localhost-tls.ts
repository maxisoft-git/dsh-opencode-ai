import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * Self-signed loopback TLS identity for the Free transport tests.
 *
 * The certificate and its private key are generated per test run into a fresh
 * temporary directory and removed when the process exits, so no private key is
 * ever committed. The shape matches what the tests need: a P-256 self-signed
 * certificate that Bun accepts as a trusted root once `NODE_EXTRA_CA_CERTS`
 * points at it, carrying the proxied `gateway.invalid` hostname and the loopback
 * names in its subject alternative names.
 *
 * Requires the `openssl` command line tool; macOS and the CI images ship it.
 */
export type LocalhostTls = { cert: Buffer, key: Buffer, certPath: string }

let generated: LocalhostTls | undefined

/** `openssl` is on PATH on macOS and the Linux CI images; Windows installs it outside PATH. */
function resolveOpenssl(): string {
  const candidates = process.platform === 'win32'
    ? ['openssl', 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe', 'C:\\Program Files\\OpenSSL-Win64\\bin\\openssl.exe']
    : ['openssl']
  for (const candidate of candidates) {
    try {
      execFileSync(candidate, ['version'], { stdio: 'pipe' })
      return candidate
    } catch {}
  }
  throw new Error('localhost-tls: no openssl executable found; it is required to generate the test TLS identity')
}

export function localhostTls(): LocalhostTls {
  if (generated) return generated
  const directory = mkdtempSync(join(tmpdir(), 'dsh-opencode-tls-'))
  process.once('exit', () => { rmSync(directory, { recursive: true, force: true }) })
  const keyPath = join(directory, 'localhost-key.pem')
  const certPath = join(directory, 'localhost-cert.pem')
  const configPath = join(directory, 'openssl.cnf')
  writeFileSync(configPath, [
    '[req]',
    'distinguished_name = dn',
    'prompt = no',
    '[dn]',
    'CN = localhost',
    '[v3]',
    'basicConstraints = critical, CA:TRUE',
    'subjectAltName = DNS:localhost, DNS:gateway.invalid, IP:127.0.0.1',
    '',
  ].join('\n'))
  const openssl = resolveOpenssl()
  const run = (...args: string[]) => { execFileSync(openssl, args, { stdio: 'pipe' }) }
  run('ecparam', '-name', 'prime256v1', '-genkey', '-noout', '-out', keyPath)
  run('req', '-new', '-x509', '-key', keyPath, '-out', certPath, '-days', '2', '-sha256',
    '-subj', '/CN=localhost', '-config', configPath, '-extensions', 'v3')
  generated = { cert: readFileSync(certPath), key: readFileSync(keyPath), certPath }
  return generated
}
