import React from 'react';
import './LivingSky.css';

/**
 * The animated background behind the whole app, at full liveliness: two sets
 * of large colour fields in the twilight family shared with the toolbar and
 * the sky panels (indigo, violet, orchid, rose, periwinkle — theme.css
 * section 12), travelling and swelling across the screen while the two sets
 * cross-fade, with a colour wheel turning behind them. Dark mode is the same
 * family at night.
 *
 * Still considerate of neurodivergent learners:
 *   - `active={false}` holds it still (inside lessons, games, a quiz in
 *     progress), so nothing moves while a child is concentrating;
 *   - the Comfort "Moving background" switch (calm mode turns it off) and
 *     reduced motion (Comfort or the OS) keep the colours but stop the motion;
 *   - focus mode and high contrast hide it;
 *   - only transform and opacity animate — no blur filters, no re-layout.
 *
 * Purely decorative: aria-hidden, no pointer events.
 */
const LivingSky = ({ active = true }) => (
  <div className={`living-sky ${active ? 'is-active' : 'is-still'}`} aria-hidden="true">
    <div className="living-sky-sweep" />
    <div className="living-sky-set living-sky-set--a">
      <div className="living-sky-field living-sky-field--1" />
      <div className="living-sky-field living-sky-field--2" />
      <div className="living-sky-field living-sky-field--3" />
      <div className="living-sky-field living-sky-field--4" />
    </div>
    <div className="living-sky-set living-sky-set--b">
      <div className="living-sky-field living-sky-field--5" />
      <div className="living-sky-field living-sky-field--6" />
      <div className="living-sky-field living-sky-field--7" />
      <div className="living-sky-field living-sky-field--8" />
    </div>
  </div>
);

export default LivingSky;
