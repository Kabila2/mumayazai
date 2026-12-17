import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Sun, Moon } from 'lucide-react';
import './DarkModeToggle.css';

const DarkModeToggle = ({ language = 'en' }) => {
  const [isDarkMode, setIsDarkMode] = useState(false);

  const translations = {
    en: {
      label: 'Dark mode',
      switchToDark: 'Switch to dark mode',
      switchToLight: 'Switch to light mode'
    },
    ar: {
      label: 'الوضع الداكن',
      switchToDark: 'التبديل إلى الوضع الداكن',
      switchToLight: 'التبديل إلى الوضع الفاتح'
    }
  };

  const t = translations[language] || translations.en;

  useEffect(() => {
    // Load dark mode preference
    const savedMode = localStorage.getItem('stellar_dark_mode');
    const prefersDark = savedMode === 'true';
    setIsDarkMode(prefersDark);
    applyDarkMode(prefersDark);
  }, []);

  const applyDarkMode = (isDark) => {
    if (isDark) {
      document.documentElement.classList.add('dark-mode');
    } else {
      document.documentElement.classList.remove('dark-mode');
    }
  };

  const toggleDarkMode = () => {
    const newMode = !isDarkMode;
    setIsDarkMode(newMode);
    localStorage.setItem('stellar_dark_mode', newMode.toString());
    applyDarkMode(newMode);

    // Haptic feedback
    if (navigator.vibrate) {
      navigator.vibrate(30);
    }
  };

  return (
    <motion.button
      type="button"
      className="dark-mode-toggle"
      onClick={toggleDarkMode}
      whileTap={{ scale: 0.97 }}
      title={isDarkMode ? t.switchToLight : t.switchToDark}
      // A toggle keeps ONE name and reports its state through aria-pressed.
      // The old label flipped to "Switch to light mode" while also saying
      // "pressed", which a screen reader read as the opposite of the truth.
      aria-label={t.label}
      aria-pressed={isDarkMode}
    >
      <span className="toggle-icon" aria-hidden="true">
        {isDarkMode ? <Moon size={18} strokeWidth={1.75} /> : <Sun size={18} strokeWidth={1.75} />}
      </span>
    </motion.button>
  );
};

export default DarkModeToggle;
