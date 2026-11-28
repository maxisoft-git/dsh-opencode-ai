/**
 * One-time carry-over of the donor plugin's profile row into this fork's row.
 *
 * DSH settings addresses a plugin by its Loader profile entry id, so this fork
 * (`opencode-ai`) is a different row than the plugin it replaces
 * (`opencode-go`). Accounts, endpoints and model overrides live in that row's
 * `user` object; credentials do not, because they are addressed by environment
 * names in the credentials service. Copying the row keeps an existing install
 * working after the swap.
 *
 * The legacy row is never deleted: a user who returns to the donor plugin finds
 * their settings intact, and a failed write leaves both rows readable.
 */
import type { Context } from '@deepseek-ai/cordis'
import { LEGACY_PROFILE_ENTRY_ID, PROFILE_ENTRY_ID } from './contracts.ts'

/** Field path operation accepted by `settings.mutate`. */
export interface MigrationOp {
  readonly op: 'set'
  readonly path: readonly string[]
  readonly value: unknown
}

/** The subset of a settings descriptor row this migration reads. */
export interface MigrationRow {
  readonly ns: string
  readonly revision: number
  readonly user?: unknown
}

/** The subset of the settings service this migration uses. */
export interface MigrationSettings {
  readonly writable: boolean
  describe(): readonly MigrationRow[]
  mutate(ns: string, ops: readonly MigrationOp[], revision: number): Promise<unknown>
}

/** A planned write: the operations plus the revision they are staged against. */
export interface MigrationPlan {
  readonly ops: readonly MigrationOp[]
  readonly revision: number
}

function userFieldsOf(row: MigrationRow | undefined): Record<string, unknown> | undefined {
  const user = row?.user
  if (typeof user !== 'object' || user === null || Array.isArray(user)) return undefined
  const fields = Object.entries(user).filter(([key, value]) => key.length > 0 && value !== undefined)
  return fields.length === 0 ? undefined : Object.fromEntries(fields)
}

/**
 * Decide whether a migration is needed, and stage it against the target row's
 * current revision. Returns `undefined` when there is nothing to carry over:
 * no legacy row, an empty legacy row, an absent target row, or a target row
 * that already holds its own overrides.
 */
export function legacyMigrationPlan(rows: readonly MigrationRow[]): MigrationPlan | undefined {
  const target = rows.find(row => row.ns === PROFILE_ENTRY_ID)
  if (target === undefined) return undefined
  if (userFieldsOf(target) !== undefined) return undefined
  const legacy = userFieldsOf(rows.find(row => row.ns === LEGACY_PROFILE_ENTRY_ID))
  if (legacy === undefined) return undefined
  return {
    ops: Object.entries(legacy).map(([key, value]) => ({ op: 'set' as const, path: [key], value })),
    revision: target.revision,
  }
}

/**
 * Run the migration once per mount: on activation, and again on any settings
 * document change until it succeeds. A refused or failed write clears the
 * attempt flag so a later change retries; nothing here throws into the plugin.
 */
export function installLegacySettingsMigration(ctx: Context): void {
  ctx.inject(['settings'], scope => {
    const settings = (scope as unknown as { settings?: MigrationSettings }).settings
    if (settings === undefined || typeof settings.describe !== 'function' || typeof settings.mutate !== 'function') return
    scope.effect(() => {
      let settled = false
      const attempt = (): void => {
        if (settled) return
        if (!settings.writable) return
        let plan: MigrationPlan | undefined
        try {
          plan = legacyMigrationPlan(settings.describe())
        } catch (error: unknown) {
          ctx.logger.warn(`llm-opencode-ai: could not inspect settings for the legacy row (${String(error)})`)
          return
        }
        if (plan === undefined) return
        settled = true
        void settings.mutate(PROFILE_ENTRY_ID, plan.ops, plan.revision).catch((error: unknown) => {
          settled = false
          ctx.logger.warn(`llm-opencode-ai: could not migrate settings from "${LEGACY_PROFILE_ENTRY_ID}" (${String(error)})`)
        })
      }
      attempt()
      const off = (scope as unknown as { on?: (event: string, listener: (ns: string) => void) => () => void })
        .on?.('settings/document-updated', (ns: string) => { if (ns === LEGACY_PROFILE_ENTRY_ID || ns === PROFILE_ENTRY_ID) attempt() })
      return () => { off?.() }
    }, 'llm-opencode-ai: legacy settings migration')
  })
}
