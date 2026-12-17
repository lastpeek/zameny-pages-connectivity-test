"use client";
import { useEffect, useState } from "react";
import { COLOR_MODE_KEY, applyColorMode, colorMode, type ColorMode } from "../src/ui/appearance";

function ThemeIcon({ mode }: { mode: ColorMode }) {
  return (
    <svg
      className="icon"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {mode === "dark" ? (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6m12 12 1.4 1.4M2.5 12h2m15 0h2M4.6 19.4 6 18M18 6l1.4-1.4" />
        </>
      ) : (
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />
      )}
    </svg>
  );
}

export default function ThemeToggle() {
  const [mode, setMode] = useState<ColorMode>("light");
  useEffect(() => {
    const restored = colorMode(document.documentElement.dataset.mode);
    setMode(restored);
    applyColorMode(restored);
  }, []);
  function toggle() {
    const next: ColorMode = mode === "dark" ? "light" : "dark";
    applyColorMode(next);
    setMode(next);
    try {
      localStorage.setItem(COLOR_MODE_KEY, next);
    } catch {
      // The theme still applies for this page view when storage is blocked.
    }
  }
  const label = mode === "dark" ? "Включить светлую тему" : "Включить тёмную тему";
  return (
    <button
      type="button"
      className="button-quiet theme-toggle"
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      <ThemeIcon mode={mode} />
      <span className="btn-label">Тема</span>
    </button>
  );
}
