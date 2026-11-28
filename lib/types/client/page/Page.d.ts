import type { PanelSectionProps } from '../panel/types.ts';
export type PageProps = Omit<PanelSectionProps, 'wide' | 'useTabInfo'>;
export declare function Page(props: PageProps): import("react").JSX.Element;
/** The left-sidebar list entry glyph; the shell owns the button and its label. */
export declare function PageGlyph(props: {
    size?: number;
}): import("react").JSX.Element;
