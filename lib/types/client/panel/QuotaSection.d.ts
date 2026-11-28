import { type UsageWindow } from '../../contracts.ts';
import type { PanelSectionProps } from './types.ts';
/** Relative countdown; the absolute stamp stays available as the title. */
export declare function remainingText(window: UsageWindow, t: (key: string) => string, now: number): string;
export declare function QuotaSection(props: PanelSectionProps): import("react").JSX.Element;
