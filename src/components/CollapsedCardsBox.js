import React, { useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import './CollapsedCardsBox.css';

/**
 * How long after hover or focus opened the box a click still counts as the
 * same gesture. A tap on a touch screen fires mouseenter, then focus, then
 * click, all within a few milliseconds; without this the click toggled the
 * box straight back shut, so on a tablet it flashed open and closed.
 */
const SAME_GESTURE_MS = 400;

/**
 * The "…" tile: everything the learner cannot start yet, folded into one box
 * that opens on hover.
 *
 * WHY
 * The home page offered every lesson, game, builder and tool at once — upwards
 * of sixteen tiles for a student, twenty-two for a teacher. For an app whose
 * learners specifically include children who find a crowded screen hard, that
 * is the first thing to fix. So the grid now shows only what is actually
 * available, and the locked remainder collapses to a single tile.
 *
 * HOVER IS NOT THE ONLY WAY IN
 * A hover-only disclosure is unusable with a keyboard, unreachable on a touch
 * screen and invisible to a screen reader, so this opens on hover, on focus,
 * and on click/tap, and closes on Escape, on a click outside, on moving the
 * pointer away, or when keyboard focus leaves it. The trigger carries
 * `aria-expanded` and points at the panel with a per-instance id (the home
 * page has two of these boxes, and they used to share one id).
 */
const CollapsedCardsBox = ({ count, label, hint, children }) => {
  const [open, setOpenState] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const openedAt = useRef(0);
  const panelId = useId();

  const setOpen = (value) => {
    setOpenState((previous) => {
      const next = typeof value === 'function' ? value(previous) : value;
      if (next && !previous) openedAt.current = Date.now();
      return next;
    });
  };

  const onTriggerClick = () => {
    // Opened by this same tap's hover/focus a moment ago: keep it open.
    if (open && Date.now() - openedAt.current < SAME_GESTURE_MS) return;
    setOpen((value) => !value);
  };

  // Close on Escape, and on a click anywhere outside — the two things a user
  // reaches for when a panel is in the way.
  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      // Focus goes back to the tile if it was inside the panel, so a
      // keyboard user is not left on a card that just disappeared.
      if (containerRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
      setOpen(false);
    };
    const onPointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  if (!count) return null;

  return (
    <div
      className={`collapsed-box ${open ? 'is-open' : ''}`}
      ref={containerRef}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onBlur={(event) => {
        // Tabbing past the last card closes the box behind the learner.
        if (event.relatedTarget && !containerRef.current?.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        ref={triggerRef}
        className="collapsed-box-trigger"
        onClick={onTriggerClick}
        onFocus={() => setOpen(true)}
        aria-expanded={open}
        aria-controls={panelId}
      >
        {/* Drawn in CSS rather than typed as "•••": the app's OpenDyslexic
            face has no U+2022 glyph, so the characters rendered as three
            tofu boxes that ran together into one solid block. */}
        <span className="collapsed-box-dots" aria-hidden="true">
          <i /><i /><i />
        </span>
        <span className="collapsed-box-count">{count}</span>
        <span className="collapsed-box-label">{label}</span>
        {hint && <span className="collapsed-box-hint">{hint}</span>}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="collapsed-box-panel"
            id={panelId}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <div className="collapsed-box-grid">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CollapsedCardsBox;
