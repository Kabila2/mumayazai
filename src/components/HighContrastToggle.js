import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  isHighContrastEnabled,
  setHighContrast,
  HIGH_CONTRAST_EVENT
} from '../utils/highContrast';
import { Contrast } from 'lucide-react';
import './HighContrastToggle.css';

const HighContrastToggle = ({ language = 'en' }) => {
  const [enabled, setEnabled] = useState(isHighContrastEnabled);

  const translations = {
    en: { label: 'High contrast', on: 'High contrast on', off: 'High contrast off' },
    ar: { label: 'تباين عالٍ', on: 'تباين عالٍ مُفعّل', off: 'تباين عالٍ مُعطّل' }
  };

  const t = translations[language] || translations.en;

  // Another screen (or a restored import) may flip it — stay in sync.
  useEffect(() => {
    const sync = () => setEnabled(isHighContrastEnabled());
    window.addEventListener(HIGH_CONTRAST_EVENT, sync);
    return () => window.removeEventListener(HIGH_CONTRAST_EVENT, sync);
  }, []);

  const toggle = () => {
    setEnabled(setHighContrast(!enabled));

    // Haptic feedback
    if (navigator.vibrate) {
      navigator.vibrate(30);
    }
  };

  const label = enabled ? t.on : t.off;

  return (
    <motion.button
      className={`high-contrast-toggle ${enabled ? 'is-on' : ''}`}
      onClick={toggle}
      whileTap={{ scale: 0.97 }}
      type="button"
      title={label}
      // One fixed name; the on/off state is aria-pressed's job.
      aria-label={t.label}
      aria-pressed={enabled}
    >
      <span className="toggle-icon" aria-hidden="true">
        <Contrast size={18} strokeWidth={1.75} />
      </span>
    </motion.button>
  );
};

export default HighContrastToggle;
