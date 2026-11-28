import { describe, expect, it, vi } from 'vitest'
import { LEGACY_PROFILE_ENTRY_ID, PROFILE_ENTRY_ID } from '../src/contracts.ts'
import {
  installLegacySettingsMigration,
  legacyMigrationPlan,
  type MigrationRow,
  type MigrationSettings,
} from '../src/migrate.ts'

const row = (ns: string, revision: number, user?: unknown): MigrationRow =>
  user === undefined ? { ns, revision } : { ns, revision, user }

describe('legacyMigrationPlan', () => {
  it('has nothing to do without any row', () => {
    expect(legacyMigrationPlan([])).toBeUndefined()
  })

  it('has nothing to do while the target row is absent', () => {
    expect(legacyMigrationPlan([row(LEGACY_PROFILE_ENTRY_ID, 1, { enabled: false })])).toBeUndefined()
  })

  it('has nothing to do when the legacy row holds no overrides', () => {
    expect(legacyMigrationPlan([row(LEGACY_PROFILE_ENTRY_ID, 1), row(PROFILE_ENTRY_ID, 2)])).toBeUndefined()
    expect(legacyMigrationPlan([
      row(LEGACY_PROFILE_ENTRY_ID, 1, {}),
      row(PROFILE_ENTRY_ID, 2, {}),
    ])).toBeUndefined()
  })

  it('never overwrites overrides the target row already carries', () => {
    expect(legacyMigrationPlan([
      row(LEGACY_PROFILE_ENTRY_ID, 1, { enabled: false }),
      row(PROFILE_ENTRY_ID, 2, { baseURL: 'https://own.example' }),
    ])).toBeUndefined()
  })

  it('stages every legacy field against the target revision', () => {
    const plan = legacyMigrationPlan([
      row(LEGACY_PROFILE_ENTRY_ID, 7, { enabled: false, accounts: [{ id: 'a', name: 'A', apiKeyEnv: 'K' }], autoSwitch: true }),
      row(PROFILE_ENTRY_ID, 9),
    ])
    expect(plan).toEqual({
      ops: [
        { op: 'set', path: ['enabled'], value: false },
        { op: 'set', path: ['accounts'], value: [{ id: 'a', name: 'A', apiKeyEnv: 'K' }] },
        { op: 'set', path: ['autoSwitch'], value: true },
      ],
      revision: 9,
    })
  })

  it('ignores undefined fields and non-object user values', () => {
    expect(legacyMigrationPlan([
      row(LEGACY_PROFILE_ENTRY_ID, 1, { enabled: false, proxyURL: undefined }),
      row(PROFILE_ENTRY_ID, 2),
    ])?.ops).toEqual([{ op: 'set', path: ['enabled'], value: false }])
    expect(legacyMigrationPlan([
      row(LEGACY_PROFILE_ENTRY_ID, 1, 'nonsense'),
      row(PROFILE_ENTRY_ID, 2),
    ])).toBeUndefined()
    expect(legacyMigrationPlan([
      row(LEGACY_PROFILE_ENTRY_ID, 1, ['enabled']),
      row(PROFILE_ENTRY_ID, 2),
    ])).toBeUndefined()
  })
})

interface Harness {
  readonly ctx: never
  readonly mutate: ReturnType<typeof vi.fn>
  readonly listeners: Map<string, (ns: string) => void>
  readonly warnings: string[]
  readonly settle: () => Promise<void>
}

function harness(rows: MigrationRow[], options: { writable?: boolean } = {}): Harness {
  const mutate = vi.fn(async () => ({}))
  const listeners = new Map<string, (ns: string) => void>()
  const warnings: string[] = []
  const settings = {
    writable: options.writable ?? true,
    describe: () => rows,
    mutate,
  } as unknown as MigrationSettings
  const scope = {
    settings,
    effect: (factory: () => () => void) => factory(),
    on: (event: string, listener: (ns: string) => void) => {
      listeners.set(event, listener)
      return () => { listeners.delete(event) }
    },
  }
  const ctx = {
    inject: (_deps: string[], callback: (s: typeof scope) => void) => { callback(scope) },
    effect: (factory: () => () => void) => factory(),
    logger: { warn: (message: string) => { warnings.push(message) } },
  }
  return {
    ctx: ctx as never,
    mutate,
    listeners,
    warnings,
    settle: () => new Promise(resolve => setImmediate(resolve)),
  }
}

describe('installLegacySettingsMigration', () => {
  it('writes the legacy row into the target row once', async () => {
    const h = harness([row(LEGACY_PROFILE_ENTRY_ID, 3, { enabled: false }), row(PROFILE_ENTRY_ID, 4)])
    installLegacySettingsMigration(h.ctx)
    await h.settle()
    expect(h.mutate).toHaveBeenCalledTimes(1)
    expect(h.mutate).toHaveBeenCalledWith(PROFILE_ENTRY_ID, [{ op: 'set', path: ['enabled'], value: false }], 4)
  })

  it('does nothing when there is nothing to carry over', async () => {
    const h = harness([row(PROFILE_ENTRY_ID, 4)])
    installLegacySettingsMigration(h.ctx)
    await h.settle()
    expect(h.mutate).not.toHaveBeenCalled()
    expect(h.listeners.size).toBe(1)
  })

  it('skips a read-only settings document', async () => {
    const h = harness([row(LEGACY_PROFILE_ENTRY_ID, 3, { enabled: false }), row(PROFILE_ENTRY_ID, 4)], { writable: false })
    installLegacySettingsMigration(h.ctx)
    await h.settle()
    expect(h.mutate).not.toHaveBeenCalled()
  })

  it('retries after a failed write on the next document change', async () => {
    const h = harness([row(LEGACY_PROFILE_ENTRY_ID, 3, { enabled: false }), row(PROFILE_ENTRY_ID, 4)])
    h.mutate.mockRejectedValueOnce(new Error('SETTINGS_CONFLICT'))
    installLegacySettingsMigration(h.ctx)
    await h.settle()
    expect(h.warnings.join('\n')).toContain('could not migrate settings')
    h.listeners.get('settings/document-updated')?.(PROFILE_ENTRY_ID)
    await h.settle()
    expect(h.mutate).toHaveBeenCalledTimes(2)
  })

  it('ignores document changes for unrelated namespaces and stops after success', async () => {
    const h = harness([row(LEGACY_PROFILE_ENTRY_ID, 3, { enabled: false }), row(PROFILE_ENTRY_ID, 4)])
    installLegacySettingsMigration(h.ctx)
    await h.settle()
    h.listeners.get('settings/document-updated')?.('some-other-plugin')
    h.listeners.get('settings/document-updated')?.(PROFILE_ENTRY_ID)
    await h.settle()
    expect(h.mutate).toHaveBeenCalledTimes(1)
  })

  it('reports an unreadable document without throwing or writing', async () => {
    const h = harness([], {})
    const broken = {
      writable: true,
      describe: () => { throw new Error('boom') },
      mutate: h.mutate,
    }
    const scope = {
      settings: broken,
      effect: (factory: () => () => void) => factory(),
      on: () => () => {},
    }
    const ctx = {
      inject: (_deps: string[], callback: (s: typeof scope) => void) => { callback(scope) },
      effect: (factory: () => () => void) => factory(),
      logger: { warn: (message: string) => { h.warnings.push(message) } },
    }
    installLegacySettingsMigration(ctx as never)
    await h.settle()
    expect(h.warnings.join('\n')).toContain('could not inspect settings')
    expect(h.mutate).not.toHaveBeenCalled()
  })

  it('stays inert without a settings service', () => {
    const factory = vi.fn()
    const scope = { effect: factory, on: () => () => {} }
    installLegacySettingsMigration({ inject: (_d: string[], cb: (s: typeof scope) => void) => cb(scope) } as never)
    expect(factory).not.toHaveBeenCalled()
  })
})
