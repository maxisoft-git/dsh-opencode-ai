/**
 * Right-sidebar tab registration.
 *
 * Three calls make the tab exist: the tab-type registry entry (which also feeds
 * the sidebar guide), the docked pane body, and the chip that names it. All of
 * them are Cordis effects, so the tab disappears exactly when the plugin does.
 */
import type { Context } from '@deepseek-ai/cordis';
import { type SidebarPanelProps } from './SidebarPanel.tsx';
/** Tab identity in the dock; also the key both slots register under. */
export declare const SIDEBAR_TAB_ID = "opencode-ai";
/** Kind used by `sidebarRight.openTab`; kept equal to the id so one token serves both. */
export declare const SIDEBAR_TAB_KIND = "opencode-ai";
type Dispose = () => void;
/**
 * Register the panel for one plugin mount. Returns a disposer that withdraws the
 * type and both slots, and also closes the tabs this plugin opened, so unloading
 * leaves no dead tab behind in a session's saved layout.
 */
export declare function registerSidebarTab(ctx: Context, props: () => Omit<SidebarPanelProps, 'useTabInfo'>, t: (key: string) => string, localeNamespace: string): Dispose;
export {};
