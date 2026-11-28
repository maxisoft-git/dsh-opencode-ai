/**
 * The full-page surface: a `main` panel plus its left-sidebar list entry.
 *
 * The shell owns the entry's button, label and selected state; this module only
 * registers the panel body and the glyph, so the page disappears with the
 * plugin exactly like the docked tab does.
 */
import type { Context } from '@deepseek-ai/cordis';
import { type PageProps } from './Page.tsx';
/** Identity shared by the `main` panel and the sidebar list entry. */
export declare const PAGE_ID = "opencode-ai";
/** Where the entry sits among the sidebar's other destinations. */
export declare const PAGE_ORDER = 30;
type Dispose = () => void;
/** Register both seats; the returned disposer withdraws them together. */
export declare function registerPage(ctx: Context, props: () => PageProps, t: (key: string) => string, localeNamespace: string): Dispose;
export {};
