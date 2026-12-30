/**
 * Studio in the shop's own colours and type (src/index.css): number-plate red, cool blue-grey ink and tarmac, and
 * Anek Latin. Red stays for warnings and the logo, as on the shop; everyday buttons and selections are ink blue.
 */
import '@fontsource-variable/anek-latin';
import { color } from '@sanity/color';
import { buildTheme } from '@sanity/ui/theme';

type Tints = Record<'50' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900' | '950', string>;

/** HSL to #rrggbb: Sanity's colour tools read hex. */
function hex(hue: number, saturation: number, lightness: number) {
  const s = saturation / 100, l = lightness / 100;
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** One hue from very light (50) to very dark (950), like Sanity's own scales. */
function scale(hue: number, saturation: number, lightness: number[]): Tints {
  const keys = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] as const;
  return Object.fromEntries(keys.map((key, index) => [key, hex(hue, saturation, lightness[index])])) as Tints;
}

// Ink #16181a is hsl(210 8% 10%); the plate is #b8141f, hsl(356 80% 40%).
const steps = [97, 93, 85, 73, 60, 48, 39, 31, 22, 14, 9];
const palette = {
  ...color,
  gray: scale(210, 7, steps),
  // Deeper than Sanity's blue, so selections and the main buttons read as the shop's ink, not a bright accent.
  blue: scale(210, 30, [96, 91, 82, 68, 52, 38, 31, 25, 19, 13, 8]),
  red: scale(356, 78, [97, 93, 85, 73, 60, 47, 40, 32, 24, 16, 10]),
};

const family = "'Anek Latin Variable', 'Anek Devanagari Variable', system-ui, sans-serif";
const base = buildTheme();

export const shopTheme = buildTheme({
  palette: palette as never,
  font: {
    ...base.fonts,
    text: { ...base.fonts.text, family },
    label: { ...base.fonts.label, family },
    heading: { ...base.fonts.heading, family },
  },
});
