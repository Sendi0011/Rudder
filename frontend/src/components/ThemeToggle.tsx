"use client";

import { useEffect, useState } from "react";
import { isTheme, themeStorageKey, themes, type Theme } from "@/lib/theme";

const labels: Record<Theme, string> = {
  light: "Light",
  warm: "Warm",
  dark: "Dark",
};

function applyTheme(next: Theme) {
  if (next === "light") {
    delete document.documentElement.dataset.theme;
    return;
  }

  document.documentElement.dataset.theme = next;
}

function ThemeIcon({ theme }: { theme: Theme }) {
  const common = {
    "aria-hidden": true,
    focusable: false,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  if (theme === "dark") {
    return (
      <svg {...common}>
        <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z" />
      </svg>
    );
  }

  if (theme === "warm") {
    return (
      <svg {...common}>
        <path d="M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Z" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("light");
  const nextTheme = themes[(themes.indexOf(theme) + 1) % themes.length] ?? "light";
  const actionLabel = `Theme: ${labels[theme]}. Switch to ${labels[nextTheme]}.`;

  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    setTheme(isTheme(current) ? current : "light");

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== themeStorageKey) return;
      const next = isTheme(event.newValue) ? event.newValue : "light";
      applyTheme(next);
      setTheme(next);
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const selectNextTheme = () => {
    applyTheme(nextTheme);

    try {
      localStorage.setItem(themeStorageKey, nextTheme);
    } catch {
      setTheme(nextTheme);
      return;
    }

    setTheme(nextTheme);
  };

  return (
    <button
      type="button"
      className="theme-toggle"
      data-theme-value={theme}
      aria-label={actionLabel}
      title={actionLabel}
      onClick={selectNextTheme}
    >
      <span className="theme-toggle__icon">
        <ThemeIcon theme={theme} />
      </span>
      <span className="theme-toggle__value">{labels[theme]}</span>
    </button>
  );
}
