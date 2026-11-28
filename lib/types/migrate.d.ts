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
import type { Context } from '@deepseek-ai/cordis';
/** Field path operation accepted by `settings.mutate`. */
export interface MigrationOp {
    readonly op: 'set';
    readonly path: readonly string[];
    readonly value: unknown;
}
/** The subset of a settings descriptor row this migration reads. */
export interface MigrationRow {
    readonly ns: string;
    readonly revision: number;
    readonly user?: unknown;
}
/** The subset of the settings service this migration uses. */
export interface MigrationSettings {
    readonly writable: boolean;
    describe(): readonly MigrationRow[];
    mutate(ns: string, ops: readonly MigrationOp[], revision: number): Promise<unknown>;
}
/** A planned write: the operations plus the revision they are staged against. */
export interface MigrationPlan {
    readonly ops: readonly MigrationOp[];
    readonly revision: number;
}
/**
 * Decide whether a migration is needed, and stage it against the target row's
 * current revision. Returns `undefined` when there is nothing to carry over:
 * no legacy row, an empty legacy row, an absent target row, or a target row
 * that already holds its own overrides.
 */
export declare function legacyMigrationPlan(rows: readonly MigrationRow[]): MigrationPlan | undefined;
/**
 * Run the migration once per mount: on activation, and again on any settings
 * document change until it succeeds. A refused or failed write clears the
 * attempt flag so a later change retries; nothing here throws into the plugin.
 */
export declare function installLegacySettingsMigration(ctx: Context): void;
