/**
 * Inline SVG icon definitions.
 *
 * Vendored rather than pulled from an icon package: this site needs about a
 * dozen icons, and an icon library would ship a runtime registry and hundreds of
 * unused glyphs to deliver them. Inlining also means icons are part of the
 * HTML, so they paint with the first render instead of causing a second
 * request or a flash of missing content on a slow facility connection.
 *
 * All icons are drawn on a 24x24 grid as strokes, not fills, and are rendered
 * by `Icon.astro` with `stroke="currentColor"`. That means every icon inherits
 * the surrounding text colour automatically and needs no per-flavour theming.
 */

export type IconName =
  | "external"
  | "phone"
  | "mail"
  | "sheet"
  | "slides"
  | "file"
  | "chevron"
  | "calendar"
  | "instagram"
  | "info"
  | "success"
  | "warning"
  | "danger";

interface IconDefinition {
  /** Inner SVG markup, drawn on a 24x24 viewBox. */
  readonly body: string;
  /**
   * Fallback accessible label, used only when an icon is rendered
   * standalone. Icons that sit beside their own text label are marked
   * `aria-hidden` and never use this.
   */
  readonly label: string;
}

export const ICONS: Record<IconName, IconDefinition> = {
  /** Arrow leaving a box — a link that goes off-site. */
  external: {
    body: '<path d="M14 4h6v6"/><path d="M20 4 10.5 13.5"/><path d="M18 13.5V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 19V8a1.5 1.5 0 0 1 1.5-1.5H11"/>',
    label: "Opens in a new tab",
  },

  /** Handset — a tel: link. */
  phone: {
    body: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 5.5h3"/><path d="M12 18.2h.01"/>',
    label: "Phone number",
  },

  /** Envelope — a mailto: link. */
  mail: {
    body: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.6 6.6 8.4 5.9 8.4-5.9"/>',
    label: "Email address",
  },

  /** Gridded table — a Google Sheets document. */
  sheet: {
    body: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18M9 9.5V20M15 9.5V20"/>',
    label: "Spreadsheet",
  },

  /** Screen on a stand — a Google Slides presentation. */
  slides: {
    body: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8.5 20.5h7"/>',
    label: "Presentation",
  },

  /** Dog-eared page — a Drive file, typically a PDF. */
  file: {
    body: '<path d="M14 3v5h5"/><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/>',
    label: "Document",
  },

  /** Right chevron — navigation within this site. */
  chevron: {
    body: '<path d="m9.5 5 7 7-7 7"/>',
    label: "Go to page",
  },

  /** Calendar grid — used beside "last updated". */
  calendar: {
    body: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    label: "Date",
  },

  /** Camera outline — the Instagram glyph, drawn in the same stroke style as
   * the rest of the set rather than as the multicolour brand mark, which would
   * need its own hex gradient and could not follow the active flavour. */
  instagram: {
    body: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.3 6.7h.01"/>',
    label: "Instagram",
  },

  info: {
    body: '<circle cx="12" cy="12" r="9"/><path d="M12 11.2v5.3"/><path d="M12 7.7h.01"/>',
    label: "Note",
  },

  success: {
    body: '<circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.8 5.4-5.4"/>',
    label: "Confirmed",
  },

  warning: {
    body: '<path d="M10.3 4.3 2.1 18.5a2 2 0 0 0 1.7 3h16.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z"/><path d="M12 9.4v4.4"/><path d="M12 17.4h.01"/>',
    label: "Warning",
  },

  danger: {
    body: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.4"/><path d="M12 16.5h.01"/>',
    label: "Important",
  },
};
