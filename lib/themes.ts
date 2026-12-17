/** Website themes chosen in /admin. The colors live in app/globals.css under html[data-theme="..."]. */
export const THEMES = [
  { id: "default", name: "Default (Ungu)", bg: "#0a0a0b", accent: "#b8a4ff", snow: false },
  { id: "klasik", name: "Natal Klasik", bg: "#0b2016", accent: "#ff7b7b", snow: true },
  { id: "salju", name: "Salju Malam", bg: "#091426", accent: "#9ad7ff", snow: true },
  { id: "candy", name: "Candy Cane", bg: "#2b0a12", accent: "#ff9fb8", snow: false },
  { id: "emas", name: "Emas Elegan", bg: "#100d05", accent: "#f2c94c", snow: true },
  { id: "christmas", name: "Classic Christmas", bg: "#750e1a", accent: "#f5d58a", snow: false },
  { id: "evergreen", name: "Evergreen Christmas", bg: "#103c2d", accent: "#f5d58a", snow: false },
  { id: "winter", name: "Winter Wonderland", bg: "#172e48", accent: "#d5efff", snow: true },
  { id: "cozy", name: "Cozy Christmas", bg: "#493327", accent: "#ffe0aa", snow: false },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export const isTheme = (s: unknown): s is ThemeId => THEMES.some((t) => t.id === s);
