import { useEffect } from "react";
import { useAppStore, type Theme } from "../store/appStore";

/**
 * Hook that applies the theme class to the document element.
 * Listens to both the user preference and the system color scheme.
 */
export function useTheme() {
  const theme = useAppStore((s) => s.theme);

  useEffect(() => {
    const applyTheme = (preference: Theme) => {
      const root = document.documentElement;
      
      if (preference === "system") {
        // Follow system preference
        const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        root.classList.toggle("dark", systemDark);
      } else {
        root.classList.toggle("dark", preference === "dark");
      }
    };

    // Apply theme immediately
    applyTheme(theme);

    // Listen for system preference changes (only matters when theme is "system")
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      if (theme === "system") {
        applyTheme("system");
      }
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, [theme]);

  return theme;
}

/**
 * Apply theme immediately on page load to prevent flash.
 * Call this before React renders.
 */
export function applyInitialTheme(preference: Theme) {
  const root = document.documentElement;
  
  if (preference === "system") {
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    root.classList.toggle("dark", systemDark);
  } else {
    root.classList.toggle("dark", preference === "dark");
  }
}
