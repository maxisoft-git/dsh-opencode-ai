/** Shared shapes for the sidebar panel's sections. */
import type { GoModelCatalog, AnalyticsQuery, AnalyticsReport, AnalyticsExport, GoUsage } from '../../contracts.ts';
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client';
import type { OpencodeGoSettings } from '../controller.ts';
/** Framework-provided tab seat; absent outside a sidebar tab body. */
export interface TabInfo {
    readonly tab?: {
        readonly visible?: boolean;
    };
    readonly panel?: {
        readonly isFloating?: boolean;
    };
    readonly sidebar?: {
        readonly expanded?: boolean;
    };
}
/** One tab section's identity in the panel's segmented control. */
export type PanelSection = 'quota' | 'models' | 'history' | 'settings';
export interface PanelSectionProps {
    settings: ConfigForm<OpencodeGoSettings>;
    readUsage: () => Promise<GoUsage>;
    readAccountUsage?: (ref: string) => Promise<GoUsage>;
    readModels?: () => Promise<GoModelCatalog>;
    readAnalytics?: (query: AnalyticsQuery, signal?: AbortSignal) => Promise<AnalyticsReport>;
    exportAnalytics?: (query: AnalyticsQuery, signal?: AbortSignal) => Promise<AnalyticsExport>;
    selectAccount?: (ref: string) => Promise<boolean>;
    t: (key: string) => string;
    getLocale?: () => string;
    useTabInfo?: () => TabInfo;
    /** Wide layout: the full page renders the same sections without inner scrolling. */
    wide?: boolean;
}
