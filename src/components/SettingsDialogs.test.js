/**
 * Keyboard behaviour of the settings surfaces: the Comfort panel keeps focus
 * on a switch after it is pressed (it used to drop to <body>), and the shared
 * confirmation dialog starts on the safe choice and cancels on Escape.
 */
import React, { useRef } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ComfortPanel from './ComfortPanel';
import ConfirmDialog from './ConfirmDialog';

// requestAnimationFrame is used to move focus after the open animation
// starts. Set up per test: CRA resets mock implementations between tests.
beforeEach(() => {
  localStorage.clear();
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(); return 1; });
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const ComfortHarness = ({ onClose = () => {} }) => {
  const anchor = useRef(null);
  return (
    <>
      <button type="button" ref={anchor}>Comfort</button>
      <ComfortPanel open onClose={onClose} anchorRef={anchor} />
    </>
  );
};

describe('ComfortPanel', () => {
  it('keeps keyboard focus on a switch after it is pressed', () => {
    render(<ComfortHarness />);
    const sounds = screen.getByRole('button', { name: /sound effects/i });
    sounds.focus();
    fireEvent.click(sounds);
    // Same element, still focused: the row is not thrown away and rebuilt.
    expect(screen.getByRole('button', { name: /sound effects/i })).toBe(sounds);
    expect(sounds).toHaveFocus();
    expect(sounds).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.getItem('stellar_sounds_enabled')).toBe('false');
  });

  it('turns every calm setting on and off together', () => {
    render(<ComfortHarness />);
    const calm = screen.getByRole('button', { name: /calm mode/i });
    fireEvent.click(calm);
    expect(document.documentElement).toHaveClass('reduced-motion');
    expect(document.documentElement.getAttribute('data-stellar-focus')).toBe('true');
    expect(document.documentElement.getAttribute('data-stellar-quiet')).toBe('true');
    expect(document.documentElement.getAttribute('data-stellar-sounds')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: /calm mode/i }));
    expect(document.documentElement).not.toHaveClass('reduced-motion');
    expect(document.documentElement.getAttribute('data-stellar-focus')).toBe('false');
  });

  it('closes on Escape', () => {
    const onClose = jest.fn();
    render(<ComfortHarness onClose={onClose} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('steps the text size and stops at the largest size', () => {
    render(<ComfortHarness />);
    const bigger = screen.getByRole('button', { name: 'Bigger text' });
    for (let i = 0; i < 8; i += 1) fireEvent.click(bigger);
    expect(document.documentElement.style.fontSize).toBe('150%');
    expect(bigger).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('150%')).toBeInTheDocument();
  });
});

describe('ConfirmDialog', () => {
  it('focuses Cancel first and cancels on Escape', () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();
    render(
      <ConfirmDialog
        open
        title="Delete all your data?"
        message="This cannot be undone."
        confirmLabel="Delete everything"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('speaks the learner\'s language', () => {
    render(
      <ConfirmDialog open language="ar" title="هل تريد إزالة صورتك؟" confirmLabel="أزل الصورة" onConfirm={() => {}} onCancel={() => {}} />
    );
    expect(screen.getByRole('alertdialog')).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('button', { name: 'إلغاء' })).toBeInTheDocument();
  });
});
