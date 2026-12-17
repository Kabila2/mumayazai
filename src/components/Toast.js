import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CircleCheck, CircleAlert, TriangleAlert, Info, X } from 'lucide-react';
import './Toast.css';

/**
 * The longest a toast stays up on its own, by kind. Errors stay longer: they
 * usually say what to do next, and a child reading slowly needs the time.
 */
const MIN_DURATION = { success: 4000, info: 4000, warning: 6000, error: 7000 };

/** The toast container sits outside the platform, so it reads the page language. */
const pageIsArabic = () =>
  typeof document !== 'undefined' && document.documentElement.lang === 'ar';

const Toast = ({ message, type = 'info', duration = 3000, onClose }) => {
  const [paused, setPaused] = useState(false);
  // The close callback is a fresh function on every container render. Kept in
  // a ref so the timer below is not restarted each time another toast is
  // added or removed (which used to keep a toast on screen indefinitely).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const remaining = useRef(Math.max(duration || 0, MIN_DURATION[type] || 4000));

  // Pauses while the pointer is over it or it has keyboard focus, so a
  // message is never pulled away mid-read.
  useEffect(() => {
    if (paused) return undefined;
    const started = Date.now();
    const timer = setTimeout(() => onCloseRef.current?.(), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(800, remaining.current - (Date.now() - started));
    };
  }, [paused]);

  const icons = {
    success: CircleCheck,
    error: CircleAlert,
    warning: TriangleAlert,
    info: Info
  };
  const Icon = icons[type] || Info;
  const closeLabel = pageIsArabic() ? 'إغلاق الرسالة' : 'Close message';

  return (
    <motion.div
      className={`toast toast-${type}`}
      // The container is the live region; an error also interrupts.
      role={type === 'error' ? 'alert' : undefined}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="toast-icon" aria-hidden="true"><Icon size={18} strokeWidth={1.75} /></div>
      <div className="toast-message">{message}</div>
      <button type="button" className="toast-close" onClick={onClose} aria-label={closeLabel}>
        <X size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </motion.div>
  );
};

export const ToastContainer = ({ toasts, removeToast }) => {
  return (
    // Always in the DOM, so screen readers have a live region to listen to
    // before the first toast arrives (a region created together with its
    // message is often not announced).
    <div className="toast-container" role="status" aria-live="polite" aria-relevant="additions">
      <AnimatePresence mode="sync">
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            message={toast.message}
            type={toast.type}
            duration={toast.duration}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </AnimatePresence>
    </div>
  );
};

export default Toast;
