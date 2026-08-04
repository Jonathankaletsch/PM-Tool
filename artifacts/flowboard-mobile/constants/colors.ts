/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#f7f7f8',
    tint: '#19d3e6',

    // Core surfaces
    background: '#0b0b0d',
    foreground: '#f7f7f8',

    // Cards / elevated surfaces
    card: '#101013',
    cardForeground: '#f7f7f8',

    // Primary action color (buttons, links, active states)
    primary: '#19d3e6',
    primaryForeground: '#071014',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#1b1b20',
    secondaryForeground: '#f7f7f8',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#17171b',
    mutedForeground: '#96969f',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#153239',
    accentForeground: '#a8f5fb',

    // Destructive actions (delete, error states)
    destructive: '#ef5965',
    destructiveForeground: '#ffffff',

    // Borders and input outlines
    border: '#24242b',
    input: '#24242b',
  },
  dark: {
    text: '#f7f7f8',
    tint: '#19d3e6',
    background: '#0b0b0d',
    foreground: '#f7f7f8',
    card: '#101013',
    cardForeground: '#f7f7f8',
    primary: '#19d3e6',
    primaryForeground: '#071014',
    secondary: '#1b1b20',
    secondaryForeground: '#f7f7f8',
    muted: '#17171b',
    mutedForeground: '#96969f',
    accent: '#153239',
    accentForeground: '#a8f5fb',
    destructive: '#ef5965',
    destructiveForeground: '#ffffff',
    border: '#24242b',
    input: '#24242b',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 8,
};

export default colors;
