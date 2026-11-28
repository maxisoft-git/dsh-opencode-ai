import type { UsagePillProps } from './UsagePill.tsx';
import type { PanelSectionProps, TabInfo } from './panel/types.ts';
export type { TabInfo } from './panel/types.ts';
export { remainingText } from './panel/QuotaSection.tsx';
export type SidebarPanelProps = Omit<UsagePillProps, 'directory'> & {
    /** Injected by the dock framework into every `sidebar.right.pane.tab` body. */
    useTabInfo?: () => TabInfo;
    /** Catalog reader, passed only where the models remote is mounted. */
    readModels?: PanelSectionProps['readModels'];
};
export declare function SidebarPanel(props: SidebarPanelProps): import("react").JSX.Element;
/** The tab chip: a glyph plus the localized name, owned by this plugin. */
export declare function makeSidebarTitle(t: (key: string) => string): () => import("react").JSX.Element;
/** The sidebar guide card: what this tab is for, in one line. */
export declare function SidebarGlyph(): import("react").JSX.Element;
