import { useEffect, useRef } from 'react';

/**
 * Keyboard behaviour shared by the first-run dialogs (sign in / sign up,
 * About, the language step and the tutorial):
 *
 *  - focus moves into the dialog when it opens (the element passed as
 *    `initialFocusRef`, or the first focusable thing inside it);
 *  - Tab and Shift+Tab cycle inside the dialog instead of wandering onto the
 *    page behind the scrim;
 *  - Escape calls `onEscape` (when given);
 *  - when the dialog closes, focus goes back to whatever had it before, so a
 *    keyboard user lands on the button they pressed rather than at the top of
 *    the page.
 *
 * The list of focusable elements is read on every Tab press, not once on
 * open, because these dialogs change while they are open (error messages,
 * the parent-email box that comes and goes with the role, tutorial steps).
 */
export const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'video[controls]',
  '[tabindex]:not([tabindex="-1"])'
].join(',');

export const getFocusable = (root) => {
  if (!root) return [];
  return Array.from(root.querySelectorAll(FOCUSABLE)).filter((el) => {
    if (el.closest('[inert], [aria-hidden="true"]')) return false;
    // A radio group is one Tab stop: only the checked radio (or the first one
    // when none is checked) takes part in the cycle.
    if (el.type === 'radio' && el.name) {
      const group = Array.from(root.querySelectorAll(`input[type="radio"][name="${el.name}"]`));
      const checked = group.find((radio) => radio.checked);
      return checked ? el === checked : el === group[0];
    }
    // Skip things that are not drawn (display: none somewhere above).
    return el.getClientRects().length > 0 || el === document.activeElement;
  });
};

/**
 * Moves focus from `active` to the next element in `list` for a Tab press
 * (backwards with Shift), wrapping at both ends. Returns the element to focus,
 * or null when the browser's own Tab handling is fine.
 */
export const nextInCycle = (list, active, backwards) => {
  if (!list.length) return null;
  const index = list.indexOf(active);
  if (index === -1) return backwards ? list[list.length - 1] : list[0];
  if (backwards && index === 0) return list[list.length - 1];
  if (!backwards && index === list.length - 1) return list[0];
  return null;
};

export default function useDialogFocus(dialogRef, { onEscape, initialFocusRef, active = true } = {}) {
  // Kept in a ref so a new onEscape function on every render does not re-run
  // the effect (which would move focus back to the start each time).
  const escapeRef = useRef(onEscape);
  escapeRef.current = onEscape;

  useEffect(() => {
    if (!active) return undefined;
    const previouslyFocused = document.activeElement;
    const dialogNode = dialogRef.current;

    // Wait a frame so the dialog (and any entrance animation wrapper) exists.
    const frame = window.requestAnimationFrame(() => {
      const root = dialogRef.current;
      if (!root) return;
      const target = initialFocusRef?.current || getFocusable(root)[0] || root;
      if (target === root && !root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });

    const onKeyDown = (event) => {
      const root = dialogRef.current;
      if (!root) return;
      if (event.key === 'Escape' && escapeRef.current) {
        event.stopPropagation();
        escapeRef.current(event);
        return;
      }
      if (event.key !== 'Tab') return;
      const next = nextInCycle(getFocusable(root), document.activeElement, event.shiftKey);
      if (next) {
        event.preventDefault();
        next.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown, true);
      // Hand focus back to the button that opened the dialog, if it is still
      // on the page — but only when focus was still in this dialog (or was
      // dropped with it). If something else has taken focus since, such as
      // the next dialog opening, leave it there.
      const current = document.activeElement;
      const focusWasHere = !current || current === document.body || (dialogNode && dialogNode.contains(current));
      if (focusWasHere && previouslyFocused && previouslyFocused !== document.body && document.contains(previouslyFocused)) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
    // initialFocusRef and dialogRef are refs: stable by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
}
