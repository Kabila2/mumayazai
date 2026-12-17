import { useEffect, useState } from 'react';

const isDark = () =>
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark-mode');

/**
 * True while <html> carries the `dark-mode` class. DarkModeToggle owns that
 * class; this only watches it, so libraries that need a JS value (MUI's theme)
 * can follow the same switch as the CSS tokens.
 */
export default function useIsDarkMode() {
  const [dark, setDark] = useState(isDark);

  useEffect(() => {
    const observer = new MutationObserver(() => setDark(isDark()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    setDark(isDark());
    return () => observer.disconnect();
  }, []);

  return dark;
}
