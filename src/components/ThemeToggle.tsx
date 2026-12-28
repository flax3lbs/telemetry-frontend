import { useState } from "react";

type Theme = "light" | "dark";

/** Must match the key that the script in index.html reads. */
const STORAGE_KEY = "theme";

/**
 * Switches between light and dark. The starting theme is set by a script in index.html,
 * which runs before the first paint so that a dark page never flashes white.
 */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(
    document.documentElement.dataset.theme === "dark" ? "dark" : "light",
  );
  const next = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${next} mode`;

  function handleClick() {
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be blocked. The switch still works, but only until the page is reloaded.
    }
  }

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={label}
      title={label}
      onClick={handleClick}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        {next === "dark" ? (
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" />
          </>
        )}
      </svg>
    </button>
  );
}
