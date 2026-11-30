export const themeStorageKey = "rudder-theme";

export const themes = ["light", "warm", "dark"] as const;

export type Theme = (typeof themes)[number];

export function isTheme(value: string | null | undefined): value is Theme {
  return value === "light" || value === "warm" || value === "dark";
}
